import * as THREE from 'three';
import { faceUVToDir } from './core/coordinates';
import { maskRadii } from './core/maskMetric';
import { RINGS_ACTIVE, RING_BANDS, bandHoleRanges, fogFarBaseM, maskCoverageM } from './world/lodRings';
import { applyBandHole, createBandHoleCenter } from './world/bandHole';
import { FloatingOrigin, REBASE_THRESHOLD_M } from './core/floatingOrigin';
import { createTerrain } from './world/terrain';
import { buildPlanet } from './world/planetMesh';
import { buildSky, spaceFactor } from './world/sky';
import { applyVoxelFade, voxelFade } from './world/voxelFade';
import { buildLandmarks } from './world/landmarks';
import { parsePreset } from './world/presets';
import { applyZoneOverlay, createZoneUniforms } from './world/zoneOverlay';
import { VoxelWorld, STONE, AIR, BEDROCK, BUILD_HEADROOM, ORE, WORKBENCH, saveKeyFor } from './voxel/world';
import { Inventory, ITEM_INGOT } from './game/inventory';
import { breakTime, MiningState } from './game/mining';
import { BOARD_REACH_M, EXIT_MAX_ALT_M, Ship } from './game/ship';
import { buildShipMesh, placeShipMesh, setShipCanopy, setShipFlying, setShipRig, SHIP_SCALE, shipSeat } from './world/shipMesh';
import { createLandingRing } from './world/landingRing';
import { checkLandingSite, HOVER_ALT_M, landingPose, type LandingSite } from './game/landing';
import { Avatar } from './player/avatar';
import { boardPose, exitPose } from './game/boarding';
import { createCockpit } from './ui/cockpit';
import { createFlightHud } from './ui/flightHud';
import { brakeLimit } from './world/approachBrake';
import { nearPlaneM } from './core/nearPlane';
import { consumesOnPlace, modeSaveSuffix, parseGameMode } from './game/gameMode';
import { relativeBearing, scanBlocks } from './game/scanner';
import { createInventoryUi } from './ui/inventoryUi';
import { createInventoryPanel } from './ui/inventoryPanel';
import { ChunkManager, VIEW_RADIUS_M } from './voxel/manager';
import { Sounds } from './audio/sfx';
import { ITEM_BLUEPRINT, STORY_LOGS, StoryProgress, storyLayout } from './game/story';
import { Onboarding, stepsFor } from './game/onboarding';
import { loadQuality, pixelRatioFor, saveQuality, type Quality } from './game/settings';
import { createBackend, SyncBackend, WorkerBackend } from './voxel/chunkBackend';
import { createBlockAtlas } from './voxel/blockTextures';
import { cellAt, columnDir } from './voxel/faceGrid';
import { Walker, type WalkerInput } from './player/walker';
import { Flight, type FlightInput } from './player/flight';
import { Hud } from './ui/hud';
import { Menu, type SpawnId } from './ui/menu';

const params = new URLSearchParams(location.search);
const preset = parsePreset(params);
const seed = Number(params.get('seed') ?? 1337) >>> 0;
const radius = Math.min(5000, Math.max(200, Number(params.get('radius') ?? preset.radius)));
// Spielmodus pro Welt (?mode=creative|story, Standard Story). Creative hat eigenen Stand.
const gameMode = parseGameMode(params.get('mode'));
// Speicherung pro Welt (Seed + Radius + Modus). Alter Preset-Key bleibt als Fallback
// lesbar – aber nur für Story, damit Creative nie Story-Stände lädt.
const SAVE_KEY = saveKeyFor(seed, radius) + modeSaveSuffix(gameMode);
// Reichweite für Abbauen/Bauen (m, Abstand Kamera → Treffer).
const REACH_M = 6;
// Stitching: Breite des Heightfield-Blend-Rings am Rand der Voxel-Abdeckung,
// in Bogenmetern (maskRadii rechnet sie in Sehnenlänge für das Uniform um).
const BLEND_RING_M = 24;
// S4: ?orbit=1 startet im Orbit (30 km), ?orbit=5000 mit eigener Höhe;
// ?rebase=… überschreibt die Rebase-Schwelle (Spec-Richtwert 10 km, messen).
const orbitParam = params.get('orbit');
const orbitAlt = orbitParam !== null && Number(orbitParam) >= 10 ? Number(orbitParam) : 30000;
const rebaseThreshold = Math.max(100, Number(params.get('rebase')) || REBASE_THRESHOLD_M);
// Startpunkt für die Welt-Auswahl im ESC-Menü (Oberfläche / Orbit / Würfelkante).
const spawn: SpawnId = params.has('orbit') ? 'orbit' : params.has('edge') ? 'edge' : 'surface';

const terrain = createTerrain(seed, preset.flat);
const world = new VoxelWorld(radius, terrain);
const inv = new Inventory();
const story = new StoryProgress();
const ship = new Ship();
let savedShip: unknown = null;
const onboarding = new Onboarding(gameMode === 'story');
const invUi = createInventoryUi(document.getElementById('inv')!);
const HOTBAR_HIDDEN_KEY = 'voxelverse.hotbarHidden';
let hotbarHidden = localStorage.getItem(HOTBAR_HIDDEN_KEY) === '1';
invUi.setHotbarVisible(!hotbarHidden);
// Inventar (Taste I) und Werkbank-Fenster (Rechtsklick auf eine Werkbank), Minecraft-Stil.
const invPanel = createInventoryPanel(document.body, {
  inv,
  onChange: () => scheduleSave(),
  onCraft: () => {
    sounds.play('craft');
    onboarding.mark('craft');
  },
});
// Start-Vorrat; ein gespeichertes Inventar ersetzt ihn beim Laden.
inv.add(STONE, 32);
{
  // Legacy-Fallback: alter Preset-Key; loadEdits prüft Seed/Radius/Version selbst.
  let raw: string | null = null;
  try {
    raw =
      localStorage.getItem(SAVE_KEY) ??
      (gameMode === 'story' ? localStorage.getItem(preset.saveKey) : null);
  } catch {
    raw = null;
  }
  if (raw && world.loadEdits(raw)) {
    try {
      const saved = JSON.parse(raw) as { inventory?: unknown; story?: unknown };
      inv.fromJSON(saved.inventory);
      story.fromJSON(saved.story);
      savedShip = (saved as { ship?: unknown }).ship;
      onboarding.fromJSON((saved as { onboarding?: unknown }).onboarding);
    } catch {
      // kaputtes Inventar: Start mit leerem Inventar, Edits bleiben
    }
  }
}

// Speichern: Fehler (z. B. voll, privates Fenster) werden sichtbar statt verschluckt;
// beim Verlassen der Seite wird sofort geschrieben, damit der 400-ms-Debounce keine
// letzten Edits verliert.
let saveStatus: 'ok' | 'error' = 'ok';
let saveTimer = 0;
function writeSave(): void {
  try {
    localStorage.setItem(
      SAVE_KEY,
      world.serialize({
        inventory: inv.toJSON(),
        story: story.toJSON(),
        onboarding: onboarding.toJSON(),
        ship: ship.toJSON(),
      }),
    );
    saveStatus = 'ok';
  } catch (err) {
    saveStatus = 'error';
    console.error('Speichern fehlgeschlagen', err);
  }
}
addEventListener('pagehide', () => {
  clearTimeout(saveTimer);
  writeSave();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    clearTimeout(saveTimer);
    writeSave();
  }
});

const renderer = new THREE.WebGLRenderer({ antialias: true });
const quality: Quality = loadQuality();
renderer.setPixelRatio(pixelRatioFor(quality, devicePixelRatio));
// Spielstand soll der Browser nicht unter Speicherdruck löschen (best effort).
void navigator.storage?.persist?.();
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb8de);
// Fog-Ende knapp hinter dem Sichtradius (S3: 200 m); skaliert mit der Höhe (S4),
// damit der Planet im Orbit nicht komplett vernebelt wird.
const fog = new THREE.Fog(0x8fb8de, 120, 205);
scene.fog = fog;

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 50000);

const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
sun.position.set(3000, 4000, 2000);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xbdd7ff, 0x3d4a35, 1.1));

// ?edge=1 spawnt 15 m vor einer Würfelkante, um den Naht-Check abzukürzen.
const edgeDir = faceUVToDir(2, 0.985, 0);
const spawnDir = params.has('edge')
  ? new THREE.Vector3(edgeDir.x, edgeDir.y, edgeDir.z)
  : new THREE.Vector3(0.2, 1, 0.1);

// S4: Floating Origin. Alles Planetennahe hängt an worldRoot; dessen Position
// ist -origin, die Kamera wird um -origin verschoben → die GPU sieht nur
// kamera-relative Koordinaten (E13). Spiel-Logik bleibt planet-lokal.
const frame = new FloatingOrigin(rebaseThreshold);
const worldRoot = new THREE.Group();
scene.add(worldRoot);
// Himmelsverlauf: Kuppel folgt der Kamera, „Oben“ kommt vom Planetenmittelpunkt.
const sky = buildSky();
scene.add(sky.mesh);
const originVec = new THREE.Vector3();

// Farb-Overlay für Würfelkanten (rot) / Ecken (gelb); F4 schaltet um.
const zone = createZoneUniforms(radius, preset.zoneOverlay);
let zoneOn = preset.zoneOverlay;

// Voxel nur in Bodennähe; aus der Höhe zeigt allein das Heightfield den Planeten.
const fade = { uVoxelFade: { value: 1 } };
const planet = buildPlanet(terrain, radius, zone, fade);
worldRoot.add(planet.group);
// Testplanet bleibt merkmalslos (glatt) – Landmarks würden Nähte verdecken.
const landmarks = preset.landmarks
  ? buildLandmarks(terrain, radius, spawnDir, seed)
  : null;
if (landmarks) worldRoot.add(landmarks.group);

// Story-Minimum (nur Story-Modus): Wrack, drei Logs und Blaupause als Marker im Planeten.
const storyGroup = new THREE.Group();
const storyPoints = gameMode === 'story' ? storyLayout(seed, spawnDir.clone().normalize(), radius) : null;
const logMarkers: THREE.Mesh[] = [];
const storyMarkerPos: THREE.Vector3[] = [];
function placeOnGround(obj: THREE.Object3D, dir: THREE.Vector3, lift: number): void {
  obj.position.copy(dir).multiplyScalar(world.groundRadiusAt(dir) + lift);
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
}
if (storyPoints) {
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(6, 2.5, 4),
    new THREE.MeshStandardMaterial({ color: 0x6b7480, roughness: 0.8 }),
  );
  placeOnGround(hull, storyPoints.wreck, 1.2);
  storyGroup.add(hull);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.2, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x2aa9ff, emissive: 0x1166aa, emissiveIntensity: 0.8 }),
  );
  placeOnGround(panel, storyPoints.blueprint, 3.2);
  storyGroup.add(panel);
  storyMarkerPos.push(storyPoints.blueprint.clone().multiplyScalar(world.groundRadiusAt(storyPoints.blueprint) + 3));
  storyPoints.logs.forEach((dir, i) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 1.4, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xe8e0c8, emissive: 0x665522, emissiveIntensity: 0.4 }),
    );
    placeOnGround(m, dir, 0.7);
    if (story.logsRead.has(STORY_LOGS[i].id)) m.visible = false;
    logMarkers.push(m);
    storyGroup.add(m);
    storyMarkerPos.push(dir.clone().multiplyScalar(world.groundRadiusAt(dir) + 1));
  });
  worldRoot.add(storyGroup);
}
const spawnDirN = spawnDir.clone().normalize();
const spawnGround = spawnDirN.clone().multiplyScalar(world.groundRadiusAt(spawnDirN));

const blockMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  metalness: 0,
  map: createBlockAtlas(),
});
applyZoneOverlay(blockMaterial, zone);
applyVoxelFade(blockMaterial, fade);
// ?sync=1: synchrone Chunk-Generierung statt Worker (Headless-Checks/Debug).
const backend = params.has('sync')
  ? new SyncBackend(seed, radius, preset.flat)
  : createBackend(seed, radius, preset.flat);
const manager = new ChunkManager(world, world.grid, worldRoot, backend, blockMaterial);
// Voxel-LOD-Ring (2/4/8 m): je Band ein eigener Manager mit eigenem Backend, weil
// ein Backend nur einen Rückruf hält. Worker-Pool klein, da die Ringe weniger Arbeit je Chunk haben.
const RING_DEBUG_COLORS = [0xff2030, 0x20e040, 0x2060ff];
// Harte Bandgrenzen: Fein-Band endet an seiner Außenkante, jeder Ring zeichnet nur
// zwischen seinen Grenzen. Ein Mittelpunkt für alle Materialien, pro Frame gesetzt.
const holeCenter = createBandHoleCenter();
const holeRanges = bandHoleRanges(radius);
applyBandHole(blockMaterial, holeCenter, {
  inner: { value: holeRanges.fine.inner },
  outer: { value: holeRanges.fine.outer },
});
const ringMaterials: THREE.Material[] = [];
const ringManagers = RING_BANDS.map((band, i) => {
  const ringBackend = params.has('sync') || typeof Worker === 'undefined'
    ? new SyncBackend(seed, radius, preset.flat)
    : new WorkerBackend(seed, radius, preset.flat, 1);
  // Eigenes Material je Ring (Zone, Fade, Grenzen); Debug ?ringdebug: einfarbig.
  let ringMaterial: THREE.Material;
  if (params.has('ringdebug')) {
    ringMaterial = new THREE.MeshBasicMaterial({ color: RING_DEBUG_COLORS[i % RING_DEBUG_COLORS.length] });
  } else {
    const std = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      map: blockMaterial.map,
    });
    applyZoneOverlay(std, zone);
    applyVoxelFade(std, fade);
    ringMaterial = std;
  }
  applyBandHole(ringMaterial, holeCenter, {
    inner: { value: holeRanges.bands[i].inner },
    outer: { value: holeRanges.bands[i].outer },
  });
  ringMaterials.push(ringMaterial);
  return new ChunkManager(world, world.grid, worldRoot, ringBackend, ringMaterial, {
    step: band.step,
    innerM: band.innerM,
    outerM: band.outerM,
  });
});
// Voxel-Kollision: Wände, Stufen (≤ 1 Block), Decken und Stütze unter Tunneln.
const sounds = new Sounds();
const walker = new Walker((dir) => world.groundRadiusAt(dir), radius, spawnDir, {
  supportRadius: (p) => world.supportRadius(p),
  solidAt: (p) => world.solidAt(p),
});
const flight = new Flight((dir) => world.groundRadiusAt(dir), radius);
flight.hoverAlt = HOVER_ALT_M;
const hud = new Hud(document.getElementById('hud')!);
// Phase 2: das Schiff. Ohne Speicherstand steht es 14 m neben dem Spawn.
const shipMesh = buildShipMesh();
worldRoot.add(shipMesh);
const groundAt = (dir: THREE.Vector3): number => world.groundRadiusAt(dir);
const siteAt = (dir: THREE.Vector3, heading: THREE.Vector3): LandingSite => checkLandingSite(groundAt, dir, heading, radius);
/** Schiff auf den Standplatz stellen; die Beine gleichen Stufen darunter aus. */
function refreshShip(): void {
  const site = siteAt(ship.dir, ship.heading);
  placeShipMesh(shipMesh, ship, site.rest);
  setShipRig(shipMesh, 1, 1, null, site.drops);
}
const landingRing = createLandingRing(groundAt, radius);
worldRoot.add(landingRing.mesh);
if (!ship.fromJSON(savedShip)) {
  const up = spawnDir.clone().normalize();
  const ref = Math.abs(up.y) < 0.99 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const side = new THREE.Vector3().crossVectors(up, ref).normalize();
  ship.park(up.clone().addScaledVector(side, 14 / radius).normalize(), side);
}
refreshShip();
const flightHud = createFlightHud(document.body);
/** Generation-Horizont: Vorausschau in Sekunden, gedeckelt in Metern. */
const LEAD_S = 2;
const LEAD_MAX_M = 150;
const leadPos = new THREE.Vector3();

// Perspektive: V wechselt zwischen 1. und 3. Person (zu Fuß und im Schiff).
const VIEW_KEY = 'voxelverse-view';
let thirdPerson = localStorage.getItem(VIEW_KEY) === 'third';
const avatar = new Avatar();
avatar.root.visible = false;
worldRoot.add(avatar.root);
/** Kopf des Läufers im Render-Raum; ab hier zählt die Reichweite zum Bauen. */
const headRender = new THREE.Vector3();
const HEAD_M = 1.5;
/** Aktueller Kameraabstand zu Fuß und Dauer ohne Bodenkontakt. */
let camDist = 0;
let offGroundS = 0;
const cockpit = createCockpit(renderer.domElement);
/** Läuft gerade die Einsteige-Animation? Dann Startpunkt und Blickrichtung. */
let boarding: { t: number; from: THREE.Vector3; side: THREE.Vector3 } | null = null;
/** Aufsetzen (land) und danach Aussteigen (exit), beides mit Kamera von außen. */
let touchdown: {
  phase: 'land' | 'exit';
  t: number;
  /** Höhe der Schiffsunterkante über dem Stand zu Beginn. */
  height: number;
  camFrom: THREE.Vector3;
} | null = null;
/** Stellung von Düsen und Fahrwerk im Flug (0 Flug, 1 Landestellung), weich nachgeführt. */
let podsNow = 0;
let gearNow = 0;
let ringTimer = 0;
/** Passt die Stelle unter dem Schiff? null = zu hoch oder gerade im Steigen. */
let landingOk: boolean | null = null;
let refusedAt = -1e9;
const boardPrompt = document.createElement('div');
boardPrompt.textContent = 'E einsteigen';
boardPrompt.style.cssText =
  'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);display:none;pointer-events:none;' +
  'padding:8px 16px;border-radius:8px;background:rgba(8,12,24,0.75);color:#fff;font:600 15px system-ui,sans-serif';
document.body.append(boardPrompt);

const menu = new Menu(document.getElementById('menu')!);
// UI-Klicks in Menü und Inventar: kurzer Klick-Ton (Delegation, damit neue Buttons gelten).
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('button, .menu-tile, .preset-btn')) sounds.play('ui');
});
// Export/Import des Spielstands als Datei. Import nur für dieselbe Welt (Seed, Radius, Modus).
menu.onQuality = (q) => saveQuality(q);
menu.onExport = () => {
  writeSave();
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) {
    menu.setSaveMessage('Noch nichts zu exportieren.');
    return;
  }
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `voxelverse-${seed}-${radius}-${gameMode}.json`;
  a.click();
  URL.revokeObjectURL(url);
  menu.setSaveMessage('Export gestartet.');
};
menu.onImport = (text) => {
  let data: { seed?: unknown; radius?: unknown; worldgenVersion?: unknown; edits?: unknown };
  try {
    data = JSON.parse(text);
  } catch {
    return 'Keine gültige JSON-Datei.';
  }
  if (data.seed !== seed || data.radius !== radius) return 'Diese Datei gehört zu einer anderen Welt.';
  if (!Array.isArray(data.edits)) return 'Die Datei enthält keine Blöcke.';
  try {
    localStorage.setItem(SAVE_KEY, text);
  } catch {
    return 'Import fehlgeschlagen: Speicher voll.';
  }
  location.reload();
  return null;
};
const hint = document.getElementById('hint')!;
let menuOpenedAt = 0;

const HINT_WALK = 'H Tasten-Hilfe';
const HINT_FLIGHT = 'H Tasten-Hilfe';

let mode: 'walk' | 'flight' = 'walk';
if (params.has('orbit')) {
  flight.startInOrbit(spawnDir, orbitAlt, walker.yaw);
  mode = 'flight';
  // Debug: ?orbit=H&ringborder=M setzt den Blick auf den Bodenpunkt M Meter Bogen
  // vom Spawn, damit eine Bandgrenze (232/320/500 m) ins Bild kommt.
  const border = Number(params.get('ringborder'));
  if (params.has('ringborder') && border > 0) {
    const axis = Math.abs(spawnDirN.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const tangent = new THREE.Vector3().crossVectors(spawnDirN, axis).normalize();
    const th = border / radius;
    const dirT = spawnDirN.clone().multiplyScalar(Math.cos(th)).addScaledVector(tangent, Math.sin(th));
    flight.lookAt(dirT.clone().multiplyScalar(world.groundRadiusAt(dirT)));
  }
}
hint.textContent = mode === 'walk' ? HINT_WALK : HINT_FLIGHT;
shipMesh.visible = mode === 'walk' || thirdPerson;

// Tasten-Hilfe: kurze Tabelle, per H ein- und ausblendbar.
const keysEl = document.createElement('div');
keysEl.id = 'keys';
keysEl.style.cssText =
  'position:fixed;top:44px;right:12px;padding:10px 14px;background:rgba(8,12,24,0.8);color:#dfe8ff;' +
  'border-radius:6px;font:12px/1.6 ui-monospace,monospace;z-index:8;display:none;pointer-events:none';
const KEY_HELP: [string, string][] = [
  ['W / S', 'vor / zurück'],
  ['A / D', 'drehen'],
  ['Space / Shift', 'springen / sprinten'],
  ['LMB halten / RMB', 'abbauen / platzieren'],
  ['RMB auf Werkbank', '3×3-Werkbank öffnen'],
  ['1–9', 'Hotbar-Slot'],
  ['I', 'Inventar'],
  ['G / E', 'Scan / Log lesen'],
  ['U', 'zurück an die Oberfläche'],
  ['E', 'Schiff ein-/aussteigen'],
  ['L / B', 'Flug: hier landen / zur Basis'],
  ['R', 'Schiff rufen'],
  ['V', '1. / 3. Person'],
  ['M / F3 / F4', 'Ton / Debug / Markierung'],
  ['O', 'Erste Schritte ein-/ausblenden'],
  ['T', 'Hotbar ein-/ausblenden'],
  ['Esc / H', 'Menü / diese Hilfe'],
];
{
  const table = document.createElement('table');
  for (const [k, v] of KEY_HELP) {
    const tr = document.createElement('tr');
    const td1 = document.createElement('td');
    td1.textContent = k;
    td1.style.cssText = 'font-weight:700;padding-right:14px;white-space:nowrap';
    const td2 = document.createElement('td');
    td2.textContent = v;
    tr.append(td1, td2);
    table.append(tr);
  }
  keysEl.append(table);
}
document.body.append(keysEl);

const input: WalkerInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
  sprint: false,
};

const flightInput: FlightInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  up: false,
  down: false,
};

const KEY_MAP: Record<string, keyof WalkerInput> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

const FLIGHT_KEY_MAP: Record<string, keyof FlightInput> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'up',
  ShiftLeft: 'down',
  ShiftRight: 'down',
};

function clearInputs(): void {
  for (const k of Object.keys(input) as (keyof WalkerInput)[]) input[k] = false;
  for (const k of Object.keys(flightInput) as (keyof FlightInput)[]) flightInput[k] = false;
}

function setMode(next: 'walk' | 'flight'): void {
  mode = next;
  if (next === 'walk') parkShipMesh();
  clearInputs();
  hint.textContent = next === 'walk' ? HINT_WALK : HINT_FLIGHT;
}

function openMenu(): void {
  const active = mode === 'walk' ? walker : flight;
  const ms = manager.stats();
  menu.show({
    mode,
    gameMode,
    quality,
    storyStatus: storyPoints
      ? `Logs ${story.logsRead.size}/${STORY_LOGS.length} · Blaupause ${story.blueprintTaken ? 'gefunden' : 'offen'}`
      : '–',
    approach: flight.approach,
    preset: preset.id,
    spawn,
    seed,
    radius,
    position: active.position,
    altitude: active.altitude,
    chunks: ms.loaded,
    wanted: ms.wanted,
    edits: world.edits.size,
    rebases: frame.rebases,
    originDist: frame.distanceTo(active.position),
    near: camera.near,
  });
  menuOpenedAt = performance.now();
  clearInputs();
}

addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && invPanel.isOpen()) {
    invPanel.close();
    e.preventDefault();
    return;
  }
  if (e.code === 'Escape') {
    // Guard: ESC beendet auch den Pointer-Lock; das darüber geöffnete Menü
    // darf nicht vom selben Tastendruck sofort wieder geschlossen werden.
    if (menu.isOpen) {
      if (performance.now() - menuOpenedAt > 150) menu.hide();
    } else if (document.pointerLockElement !== renderer.domElement) {
      openMenu();
    }
    e.preventDefault();
    return;
  }
  if (e.code === 'F3') {
    hud.toggle();
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyM') {
    sounds.muted = !sounds.muted;
    e.preventDefault();
    return;
  }
  if (e.code === 'F4') {
    zoneOn = !zoneOn;
    zone.uZoneMix.value = zoneOn ? 1 : 0;
    e.preventDefault();
    return;
  }
  if (menu.isOpen) return;
  if (boarding || touchdown) return;
  if (invPanel.isOpen()) {
    if (e.code === 'KeyI' || e.code === 'KeyE') {
      invPanel.close();
      // Wie in Minecraft direkt weiterspielen; lehnt der Browser ab, reicht ein Klick.
      void Promise.resolve(renderer.domElement.requestPointerLock()).catch(() => {});
    }
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyI' && mode === 'walk') {
    openInvWindow('inv');
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyH') {
    keysEl.style.display = keysEl.style.display === 'none' ? 'block' : 'none';
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyT') {
    hotbarHidden = !hotbarHidden;
    localStorage.setItem(HOTBAR_HIDDEN_KEY, hotbarHidden ? '1' : '0');
    invUi.setHotbarVisible(!hotbarHidden);
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyO') {
    onboardHidden = !onboardHidden;
    localStorage.setItem(ONBOARD_HIDDEN_KEY, onboardHidden ? '1' : '0');
    renderOnboarding();
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyV') {
    thirdPerson = !thirdPerson;
    localStorage.setItem(VIEW_KEY, thirdPerson ? 'third' : 'first');
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyF' && mode === 'walk') {
    // Story: nur mit dem Schiff; Creative darf von überall starten.
    if (gameMode === 'creative' || distanceToShip() <= BOARD_REACH_M) boardShip();
    else showStoryMessage('Zum Fliegen ans Schiff gehen und E drücken.');
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyE' && mode === 'walk') {
    if (interactStory()) {
      e.preventDefault();
      return;
    }
    if (distanceToShip() <= BOARD_REACH_M) {
      boardShip();
      e.preventDefault();
      return;
    }
  }
  if (e.code === 'KeyE' && mode === 'flight') {
    if (flight.altitude <= EXIT_MAX_ALT_M) tryLand();
    else showStoryMessage('Zu hoch zum Aussteigen – erst landen (L).');
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyR' && mode === 'walk') {
    recallShip();
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyU' && mode === 'walk') {
    // Anti-Softlock: zurück an die Oberfläche, falls man in einem Loch oder Tunnel feststeckt.
    walker.unstuck();
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyL' && mode === 'flight') {
    flight.beginApproach(flight.position); // direkt unter dem Schiff landen
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyB' && mode === 'flight') {
    flight.beginApproach(spawnDir); // zurück zur Basis
    e.preventDefault();
    return;
  }
  if (mode === 'walk' && handleItemKey(e.code)) {
    e.preventDefault();
    return;
  }
  if (mode === 'walk') {
    const key = KEY_MAP[e.code];
    if (key) {
      input[key] = true;
      e.preventDefault();
    }
  } else {
    const key = FLIGHT_KEY_MAP[e.code];
    if (key) {
      flightInput[key] = true;
      e.preventDefault();
    }
  }
});
addEventListener('keyup', (e) => {
  if (mode === 'walk') {
    const key = KEY_MAP[e.code];
    if (key) input[key] = false;
  } else {
    const key = FLIGHT_KEY_MAP[e.code];
    if (key) flightInput[key] = false;
  }
});

renderer.domElement.addEventListener('click', () => {
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  hint.classList.toggle('hidden', locked);
  if (locked) menu.hide();
  // Inventar/Werkbank geben den Zeiger selbst frei – dann kein Menü dahinter öffnen.
  else if (!menu.isOpen && !invPanel.isOpen()) openMenu();
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  if (mode === 'walk') walker.look(e.movementX, e.movementY, 0.0022);
  else flight.look(e.movementX, e.movementY, 0.0022);
});

const raycaster = new THREE.Raycaster();
const CENTER = new THREE.Vector2(0, 0);

/** Item-Tasten: 1–9 wählen den Hotbar-Slot; G Scan. */
/** Story-Interaktion (E): Log lesen oder Blaupause aufnehmen, wenn man nah genug steht. */
const STORY_REACH_M = 4;
function interactStory(): boolean {
  if (!storyPoints) return false;
  const pos = walker.position;
  const near = (i: number): boolean => pos.distanceTo(storyMarkerPos[i]) <= STORY_REACH_M;
  if (!story.blueprintTaken && near(0)) {
    story.blueprintTaken = true;
    onboarding.mark('blueprint');
    inv.add(ITEM_BLUEPRINT, 1);
    scheduleSave();
    showStoryMessage('Blaupause gefunden – im Inventar unter „Blaupause“.');
    return true;
  }
  for (let i = 0; i < STORY_LOGS.length; i++) {
    if (!near(i + 1)) continue;
    const log = STORY_LOGS[i];
    onboarding.mark('log');
    if (story.readLog(log.id)) {
      logMarkers[i].visible = false;
      scheduleSave();
    }
    showStoryMessage(`${log.title}: ${log.text}`);
    return true;
  }
  return false;
}

let storyMsgTimer = 0;
function showStoryMessage(text: string): void {
  let el = document.getElementById('story-msg');
  if (!el) {
    el = document.createElement('div');
    el.id = 'story-msg';
    el.style.cssText =
      'position:fixed;left:50%;bottom:170px;transform:translateX(-50%);max-width:min(560px,90vw);' +
      'padding:12px 16px;background:rgba(10,14,20,0.85);color:#eef;border:1px solid #4a6;' +
      'border-radius:6px;font:14px/1.4 system-ui,sans-serif;z-index:20;pointer-events:none';
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.style.display = 'block';
  clearTimeout(storyMsgTimer);
  storyMsgTimer = window.setTimeout(() => {
    el!.style.display = 'none';
  }, 9000);
}

/** Inventar oder Werkbank öffnen: Mauszeiger frei, Bewegungstasten aus. */
function openInvWindow(kind: 'inv' | 'table'): void {
  clearInputs();
  if (document.pointerLockElement) document.exitPointerLock();
  if (kind === 'table') invPanel.openTable();
  else invPanel.openInventory();
}

function shipFeet(): THREE.Vector3 {
  return ship.dir.clone().multiplyScalar(world.groundRadiusAt(ship.dir));
}

function distanceToShip(): number {
  return walker.position.distanceTo(shipFeet());
}

/** Am Schiff: erst die Animation, dann abheben. Creative (F aus der Ferne): sofort starten. */
function boardShip(): void {
  if (distanceToShip() > BOARD_REACH_M) {
    flight.takeoff(walker.position, walker.yaw, walker.pitch);
    setMode('flight');
    return;
  }
  const from = walker.position.clone();
  const side = from.clone().sub(shipFeet());
  const up = from.clone().normalize();
  side.addScaledVector(up, -side.dot(up)).normalize();
  walker.velocity.set(0, 0, 0);
  lmbHeld = false;
  clearInputs();
  boarding = { t: 0, from, side };
}

/** Figur springt in den Sitz; die Kamera schaut von außen zu. */
function updateBoarding(dt: number): void {
  if (!boarding) return;
  if (!menu.isOpen) boarding.t += dt;
  const pose = boardPose(boarding.t);
  const up = boarding.from.clone().normalize();
  shipMesh.visible = true;
  setShipCanopy(shipMesh, pose.canopy);
  const seat = shipSeat(shipMesh, new THREE.Vector3());

  // Sprungbogen vom Standplatz in den Sitz (Sitzhöhe = Hüfte der Figur).
  const pos = boarding.from.clone().lerp(seat.clone().addScaledVector(up, -0.6), pose.jump);
  pos.addScaledVector(up, Math.sin(pose.jump * Math.PI) * 1.8);
  avatar.root.visible = true;
  avatar.root.position.copy(pos);
  const face = seat.clone().sub(boarding.from);
  face.addScaledVector(up, -face.dot(up)).normalize();
  const x = new THREE.Vector3().crossVectors(face, up);
  avatar.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, face.clone().negate()));
  avatar.animate(0, 0, pose.jump > 0 && pose.jump < 1, dt);

  camera.position.copy(boarding.from).addScaledVector(boarding.side, 6).addScaledVector(up, 4);
  camera.up.copy(up);
  camera.lookAt(shipFeet().addScaledVector(up, 1.8));

  if (pose.done) {
    boarding = null;
    setShipCanopy(shipMesh, 0);
    // Abheben mit ausgefahrenem Fahrwerk, es klappt im Steigen ein.
    podsNow = 1;
    gearNow = 1;
    flight.takeoff(shipFeet(), walker.yaw, walker.pitch);
    setMode('flight');
  }
}

/** Bugrichtung beim Landen: Blickrichtung, auf die Oberfläche gelegt. */
function landingSpot(): Ship {
  const spot = new Ship();
  spot.park(flight.position, camera.getWorldDirection(new THREE.Vector3()));
  return spot;
}

/** Alle Landewege (L, B, E, Shift) enden hier: eben genug → aufsetzen, sonst schweben bleiben. */
function tryLand(): void {
  const spot = landingSpot();
  const site = siteAt(spot.dir, spot.heading);
  if (!site.flat) {
    landingRing.show(spot.dir, spot.heading, false);
    if (performance.now() - refusedAt > 3000) {
      refusedAt = performance.now();
      // Blick nach unten, damit man den Kreis sieht.
      flight.pitch = Math.min(flight.pitch, thirdPerson ? -0.35 : -1.25);
      showStoryMessage('Zu uneben zum Landen – such dir eine ebene Stelle.');
    }
    return;
  }
  const height = Math.max(0, flight.position.length() - 2 * SHIP_SCALE - site.rest);
  ship.park(spot.dir, spot.heading);
  placeShipMesh(shipMesh, ship, site.rest + height);
  setShipRig(shipMesh, podsNow, gearNow, 0.5, site.drops);
  landingRing.hide();
  clearInputs();
  flight.velocity.set(0, 0, 0);
  flight.approach = false;
  touchdown = { phase: 'land', t: 0, height, camFrom: camera.position.clone() };
  scheduleSave();
}

/** Aufsetzen und Aussteigen abspielen. Die Kamera schaut von der Seite zu. */
function updateTouchdown(dt: number): void {
  if (!touchdown) return;
  if (!menu.isOpen) touchdown.t += dt;
  const site = siteAt(ship.dir, ship.heading);
  const up = ship.dir.clone();
  const exit = ship.exitDir(radius);
  const exitPos = exit.clone().multiplyScalar(world.groundRadiusAt(exit));
  shipMesh.visible = true;

  let height = 0;
  if (touchdown.phase === 'land') {
    const pose = landingPose(touchdown.t);
    height = touchdown.height * pose.height;
    placeShipMesh(shipMesh, ship, site.rest + height);
    // Was beim Anflug schon ausgefahren war, bleibt draußen.
    podsNow = Math.max(podsNow, pose.pods);
    gearNow = Math.max(gearNow, pose.gear);
    setShipRig(shipMesh, podsNow, gearNow, pose.thrust, site.drops);
    flight.position.copy(up).multiplyScalar(site.rest + height + 2 * SHIP_SCALE);
    avatar.root.visible = false;
    if (pose.done) {
      touchdown.phase = 'exit';
      touchdown.t = 0;
    }
  } else {
    const pose = exitPose(touchdown.t);
    placeShipMesh(shipMesh, ship, site.rest);
    const sink = 0.22 * Math.exp(-5 * touchdown.t) * Math.sin(12 * touchdown.t);
    setShipRig(shipMesh, 1, 1, null, site.drops, sink);
    setShipCanopy(shipMesh, pose.canopy);
    const seat = shipSeat(shipMesh, new THREE.Vector3()).addScaledVector(up, -0.6);
    const pos = exitPos.clone().lerp(seat, pose.jump);
    pos.addScaledVector(up, Math.sin(pose.jump * Math.PI) * 1.8);
    avatar.root.visible = true;
    avatar.root.position.copy(pos);
    const face = exitPos.clone().sub(seat);
    face.addScaledVector(up, -face.dot(up)).normalize();
    const x = new THREE.Vector3().crossVectors(face, up);
    avatar.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, face.clone().negate()));
    avatar.animate(0, 0, pose.jump > 0 && pose.jump < 1, dt);
    if (pose.done) {
      setShipCanopy(shipMesh, 0);
      walker.position.copy(exit).multiplyScalar(world.groundRadiusAt(exit) + 0.1);
      walker.velocity.set(0, 0, 0);
      walker.yaw = flight.yaw;
      walker.pitch = 0;
      walker.onGround = false;
      touchdown = null;
      setMode('walk');
      return;
    }
  }

  // Kamera: beim Aufsetzen von hinten (Verfolger), zum Aussteigen weich auf die Ausstiegsseite.
  const out = exitPos.clone().addScaledVector(up, -exitPos.dot(up)).normalize();
  const chase = up.clone().multiplyScalar(site.rest + 6 + height * 0.7)
    .addScaledVector(ship.heading, -14)
    .addScaledVector(out, 3);
  const beside = up.clone().multiplyScalar(site.rest + 5)
    .addScaledVector(out, 13)
    .addScaledVector(ship.heading, 7);
  const ease = (x: number): number => {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
  };
  const camPos = chase.lerp(beside, touchdown.phase === 'land' ? 0 : ease(touchdown.t / 0.8));
  const camDir = camPos.clone().normalize();
  const floor = world.groundRadiusAt(camDir) + 2.5;
  if (camPos.length() < floor) camPos.copy(camDir).multiplyScalar(floor);
  const k = touchdown.phase === 'land' ? ease(touchdown.t / 0.8) : 1;
  camera.position.copy(touchdown.camFrom).lerp(camPos, k);
  camera.up.copy(up);
  camera.lookAt(up.clone().multiplyScalar(site.rest + height + 1.5));
}

/** Anti-Softlock: Schiff neben den Spieler holen, falls es weit weg oder verbaut ist. */
function recallShip(): void {
  const forward = camera.getWorldDirection(new THREE.Vector3());
  const up = walker.position.clone().normalize();
  forward.addScaledVector(up, -forward.dot(up)).normalize();
  const spot = up.clone().addScaledVector(forward, 8 / radius).normalize();
  // Quer zum Blick, damit man die Seite des Schiffs sieht.
  ship.park(spot, new THREE.Vector3().crossVectors(forward, up));
  refreshShip();
  scheduleSave();
  showStoryMessage('Schiff gerufen – es steht vor dir.');
}

/**
 * Läuft nach applyToCamera (Kamera steht in 1. Person, planet-lokal): stellt Figur bzw. Schiff
 * und rückt die Kamera in der 3. Person nach hinten.
 */
function updateView(dt: number): void {
  const walking = mode === 'walk';
  // Zu Fuß die geglättete Position: sonst springen Figur und Kamera an jeder Stufe.
  const body = walking ? walker.visualFeet(new THREE.Vector3()) : flight.position;
  const up = body.clone().normalize();
  const look = camera.getWorldDirection(new THREE.Vector3());
  const flat = look.clone().addScaledVector(up, -look.dot(up)).normalize();

  avatar.root.visible = walking && thirdPerson;
  shipMesh.visible = walking || thirdPerson;
  if (walking) {
    avatar.root.position.copy(body);
    const x = new THREE.Vector3().crossVectors(flat, up);
    avatar.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, flat.clone().negate()));
    const v = walker.velocity;
    const speed = v.clone().addScaledVector(up, -v.dot(up)).length();
    // An Stufen verliert der Läufer kurz den Bodenkontakt; erst echtes Fliegen zeigt die Sprunghaltung.
    offGroundS = walker.onGround ? 0 : offGroundS + dt;
    avatar.animate(speed, walker.pitch, offGroundS > 0.15, dt);
  } else if (thirdPerson) {
    // Schiff unter den Flugpunkt hängen; Nase folgt dem Blick, aber nicht bis senkrecht.
    // In Landestellung liegt das Schiff waagerecht.
    const pitch = Math.max(-0.5, Math.min(0.5, flight.pitch)) * (1 - podsNow);
    const nose = flat.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
    const top = up.clone().addScaledVector(nose, -up.dot(nose)).normalize();
    const x = new THREE.Vector3().crossVectors(top, nose);
    shipMesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, top, nose));
    const time = performance.now() / 1000;
    shipMesh.rotateZ(Math.sin(time * 2.1) * 0.035 * podsNow);
    shipMesh.rotateX(Math.sin(time * 1.6 + 1) * 0.02 * podsNow);
    const height = Math.max(world.groundRadiusAt(up), flight.position.length() - 2 * SHIP_SCALE);
    shipMesh.position.copy(up).multiplyScalar(height);
    const thrust = Math.max(0.45 * podsNow, Math.min(1, flight.velocity.length() / 60));
    setShipRig(shipMesh, podsNow, gearNow, thrust, [0, 0, 0, 0]);
  }

  const head = walking ? body.clone().addScaledVector(up, HEAD_M) : flight.position;
  headRender.set(head.x - frame.origin.x, head.y - frame.origin.y, head.z - frame.origin.z);
  if (!thirdPerson) return;

  const wanted = head.clone()
    .addScaledVector(look, walking ? -4.5 : -16)
    .addScaledVector(up, walking ? 0.7 : 3.5);
  // Nicht durch Wände oder unter den Boden: Strahl vom Kopf zur Kamera.
  const offset = wanted.clone().sub(head);
  let dist = offset.length();
  offset.normalize();
  if (walking) {
    raycaster.set(headRender, offset);
    raycaster.far = dist;
    const hit = raycaster.intersectObjects([...manager.meshes.values()], false)[0];
    raycaster.far = Infinity;
    if (hit) dist = Math.max(0.3, hit.distance - 0.3);
    // Sofort heranrücken, aber weich zurückfahren, damit Kanten die Kamera nicht zappeln lassen.
    camDist = dist < camDist ? dist : camDist + (dist - camDist) * (1 - Math.exp(-4 * dt));
    dist = camDist;
  }
  camera.position.copy(head).addScaledVector(offset, dist);
  const camDir = camera.position.clone().normalize();
  const floor = world.groundRadiusAt(camDir) + 0.4;
  if (!walking && camera.position.length() < floor) camera.position.copy(camDir).multiplyScalar(floor);
  if (dist < 1.2) avatar.root.visible = false; // Kamera steckt sonst im Helm
  // Beim Schweben etwas nach unten schauen, damit der Landekreis im Bild ist.
  if (!walking) camera.rotateX(-0.36 * podsNow);
}

/** Sinkflug: Düsen schwenken, Fahrwerk ausfahren; über unebenem Grund den roten Kreis zeigen. */
function updateFlightRig(dt: number): void {
  if (mode !== 'flight') {
    landingOk = null;
    landingRing.hide();
    return;
  }
  const alt = flight.altitude;
  const sinking = flight.velocity.dot(flight.position) < 0;
  const toward = (now: number, on: boolean): number => now + Math.max(-dt / 0.9, Math.min(dt / 0.9, (on ? 1 : 0) - now));
  const hovering = alt < 35 && flight.velocity.length() < 12;
  podsNow = toward(podsNow, hovering || (flight.approach && alt < 90) || (sinking && alt < 40) || alt < HOVER_ALT_M + 2);
  gearNow = toward(gearNow, hovering || (flight.approach && alt < 45) || (sinking && alt < 25) || alt < HOVER_ALT_M + 2);
  ringTimer -= dt;
  if (ringTimer > 0) return;
  ringTimer = 0.1;
  // Beim Steigen nach dem Start braucht es keinen Kreis.
  const climbing = flight.velocity.dot(flight.position) > 2 * flight.position.length();
  if (alt >= 35 || climbing) {
    landingOk = null;
    landingRing.hide();
    return;
  }
  const spot = landingSpot();
  landingOk = siteAt(spot.dir, spot.heading).flat;
  landingRing.show(spot.dir, spot.heading, landingOk);
}

/** Zurück auf den Standplatz, wenn das Flugschiff nicht mehr gebraucht wird. */
function parkShipMesh(): void {
  setShipFlying(shipMesh, false, 0);
  refreshShip();
}

function handleItemKey(code: string): boolean {
  const digit = /^Digit([1-9])$/.exec(code);
  if (digit) {
    inv.select(Number(digit[1]) - 1);
    return true;
  }
  if (code === 'KeyG') {
    onboarding.mark('scan');
    invUi.showScan(scanOre(), SCAN_RADIUS);
    return true;
  }
  return false;
}

const SCAN_RADIUS = 16;
/** Zelle des zuletzt gefundenen nächsten Erzes, Ziel der Richtungsanzeige. */
let scanTarget: ReturnType<typeof cellAt> | null = null;

/**
 * Zelle, in der der Körper steht. Die Füße liegen genau auf einer Blockgrenze,
 * dort springt k von Bild zu Bild; deshalb einen halben Block höher messen.
 */
function bodyCell() {
  return cellAt(world.grid, walker.position.clone().addScaledVector(walker.position.clone().normalize(), 0.5));
}

function scanOre() {
  const c = bodyCell();
  const res = scanBlocks(
    (dk, di, dj) => world.getBlock(c.face, c.i + di, c.j + dj, c.k + dk),
    ORE,
    SCAN_RADIUS,
  );
  scanTarget =
    res.count > 0
      ? { face: c.face, i: c.i + res.nearestDi, j: c.j + res.nearestDj, k: c.k + res.nearestDk }
      : null;
  return res;
}

/** Pfeil pro Frame nachführen, damit er beim Umsehen und Laufen stimmt. */
function updateScanPointer(): void {
  if (!invUi.scanVisible()) return;
  if (mode !== 'walk') return invUi.hideScan();
  // Abgebautes Ziel: auf das nächste Vorkommen weiterspringen.
  const t = scanTarget;
  if (t && world.getBlock(t.face, t.i, t.j, t.k) !== ORE) invUi.showScan(scanOre(), SCAN_RADIUS);
  if (!scanTarget) return;
  const { face, i, j, k } = scanTarget;
  const d = columnDir(world.grid, face, i, j);
  const toTarget = new THREE.Vector3(d.x, d.y, d.z)
    .multiplyScalar(world.grid.radius + k + 0.5)
    .sub(walker.position);
  const up = walker.position.clone().normalize();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const horizontal = toTarget.clone().addScaledVector(up, -toTarget.dot(up)).length();
  invUi.pointScan(
    relativeBearing(up, right, toTarget),
    horizontal,
    k - bodyCell().k,
  );
}

function scheduleSave(): void {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(writeSave, 400);
}

/** Block unter dem Fadenkreuz (innerhalb der Reichweite): Zelle und Schlüssel. */
function lookTarget(): { cell: ReturnType<typeof cellAt>; key: string } | null {
  raycaster.setFromCamera(CENTER, camera);
  const hit = raycaster.intersectObjects([...manager.meshes.values()], false)[0];
  if (!hit || !hit.face || hit.point.distanceTo(headRender) > REACH_M) return null;
  const p = hit.point.clone().addScaledVector(hit.face.normal, -0.5);
  p.x += frame.origin.x;
  p.y += frame.origin.y;
  p.z += frame.origin.z;
  const cell = cellAt(world.grid, p);
  return { cell, key: `${cell.face}:${cell.i}:${cell.j}:${cell.k}` };
}

/** Rechtsklick: Werkbank öffnen, sonst den gewählten Block setzen. */
function placeTarget(): void {
  raycaster.setFromCamera(CENTER, camera);
  const hit = raycaster.intersectObjects([...manager.meshes.values()], false)[0];
  if (!hit || !hit.face || hit.point.distanceTo(headRender) > REACH_M) return;
  const inside = hit.point.clone().addScaledVector(hit.face.normal, -0.5);
  inside.x += frame.origin.x;
  inside.y += frame.origin.y;
  inside.z += frame.origin.z;
  const ic = cellAt(world.grid, inside);
  if (world.getBlock(ic.face, ic.i, ic.j, ic.k) === WORKBENCH) {
    openInvWindow('table');
    return;
  }
  const p = hit.point.clone().addScaledVector(hit.face.normal, 0.5);
  p.x += frame.origin.x;
  p.y += frame.origin.y;
  p.z += frame.origin.z;
  const cell = cellAt(world.grid, p);
  // Bauhöhe begrenzt: nur Höhen, die das Streaming und die Stütze abdeckt.
  if (cell.k > world.surfaceK(cell.face, cell.i, cell.j) + BUILD_HEADROOM) return;
  // Nicht in den Spieler hinein bauen.
  const pc = cellAt(world.grid, walker.position);
  if (pc.face === cell.face && pc.i === cell.i && pc.j === cell.j) {
    const feetK = Math.floor(walker.position.length() - radius);
    if (cell.k >= feetK && cell.k <= feetK + 1) return;
  }
  // Platzieren braucht einen Block (keine Werkzeuge/Items) im gewählten Slot.
  const placeId = inv.selectedBlock;
  if (placeId === AIR || placeId >= ITEM_INGOT) return;
  if (consumesOnPlace(gameMode) && inv.count(placeId) < 1) return;
  world.setBlock(cell.face, cell.i, cell.j, cell.k, placeId);
  // Creative: Platzieren verändert das Inventar nicht.
  if (consumesOnPlace(gameMode)) inv.take(placeId);
  sounds.play('place');
  onboarding.mark('place');
  manager.remeshAround(cell.face, cell.i, cell.j, cell.k);
  scheduleSave();
}

/** Abbauen ist fertig: Block entfernen und ins Inventar legen (Story). */
function breakBlock(cell: ReturnType<typeof cellAt>): void {
  const mined = world.getBlock(cell.face, cell.i, cell.j, cell.k);
  if (mined === AIR || mined === BEDROCK) return;
  world.setBlock(cell.face, cell.i, cell.j, cell.k, AIR);
  // Creative: Abbauen füllt kein Inventar.
  if (consumesOnPlace(gameMode)) inv.add(mined);
  sounds.play('mine');
  onboarding.mark('mine');
  manager.remeshAround(cell.face, cell.i, cell.j, cell.k);
  scheduleSave();
}

// Abbauen: LMB halten, Dauer je nach Werkzeug im gewählten Slot (game/mining.ts).
let lmbHeld = false;
const mining = new MiningState();
let mineBarEl: HTMLElement | null = null;
function showMineBar(fraction: number): void {
  if (!mineBarEl) {
    mineBarEl = document.createElement('div');
    mineBarEl.style.cssText =
      'position:fixed;left:50%;top:calc(50% + 22px);transform:translateX(-50%);width:80px;height:6px;' +
      'background:rgba(0,0,0,0.5);border:1px solid #111;border-radius:3px;overflow:hidden;pointer-events:none;z-index:5';
    const fill = document.createElement('div');
    fill.style.cssText = 'height:100%;width:0;background:#e8e8e8';
    mineBarEl.append(fill);
    document.body.append(mineBarEl);
  }
  const visible = fraction > 0;
  mineBarEl.style.display = visible ? 'block' : 'none';
  if (visible) (mineBarEl.firstChild as HTMLElement).style.width = `${Math.round(fraction * 100)}%`;
}

function updateMining(dt: number): void {
  const active =
    lmbHeld &&
    mode === 'walk' &&
    !boarding &&
    !touchdown &&
    document.pointerLockElement === renderer.domElement &&
    !menu.isOpen &&
    !invPanel.isOpen();
  const target = active ? lookTarget() : null;
  const tool = inv.slots[inv.selected]?.id ?? AIR;
  const needS = target ? breakTime(world.getBlock(target.cell.face, target.cell.i, target.cell.j, target.cell.k), tool) : Infinity;
  if (mining.update(dt, target?.key ?? null, needS) && target) {
    breakBlock(target.cell);
    mining.reset();
  }
  showMineBar(target ? mining.fraction(needS) : 0);
}

document.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== renderer.domElement || mode !== 'walk' || boarding || touchdown) return;
  if (e.button === 0) lmbHeld = true;
  if (e.button === 2) placeTarget();
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) lmbHeld = false;
});
window.addEventListener('blur', () => {
  lmbHeld = false;
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Eigene Zeitmessung statt THREE.Clock (seit r183 veraltet). rawDt geht unverändert
// an das HUD, damit FPS und Frame-Max echte Werte zeigen; dt ist für die Simulation gekappt.
let lastFrameT = performance.now();
// Onboarding-Checkliste (unten links, verschwindet nach Abschluss).
let onboardEl: HTMLElement | null = null;
let onboardHideTimer = 0;
// O blendet die Checkliste aus; die Wahl bleibt gespeichert.
const ONBOARD_HIDDEN_KEY = 'voxelverse.onboardingHidden';
let onboardHidden = localStorage.getItem(ONBOARD_HIDDEN_KEY) === '1';
function renderOnboarding(): void {
  if (!onboardEl) {
    onboardEl = document.createElement('div');
    onboardEl.id = 'onboarding';
    onboardEl.style.cssText =
      'position:fixed;left:12px;top:45%;max-width:320px;padding:10px 12px;background:rgba(10,14,20,0.78);' +
      'color:#e6ecf2;border-radius:6px;font:13px/1.5 system-ui,sans-serif;z-index:10;pointer-events:none';
    document.body.appendChild(onboardEl);
  }
  const items = onboarding.items;
  const head = onboarding.complete ? 'Erste Schritte geschafft' : 'Erste Schritte';
  onboardEl.innerHTML =
    `<div style="font-weight:600;margin-bottom:4px">${head}</div>` +
    items
      .map((i) => `<div style="opacity:${i.done ? 0.5 : 1}">${i.done ? '☑' : '☐'} ${i.text}</div>`)
      .join('');
  onboardEl.style.display = onboardHidden ? 'none' : 'block';
  if (onboarding.complete) {
    clearTimeout(onboardHideTimer);
    onboardHideTimer = window.setTimeout(() => {
      if (onboardEl) onboardEl.style.display = 'none';
    }, 6000);
  }
}
onboarding.onChange = renderOnboarding;
if (stepsFor(gameMode === 'story').length > 0) renderOnboarding();
// Gehen zählt erst ab ca. 4 m Strecke, damit Stehenbleiben oder Drehen nicht reicht.
const onboardLastPos = walker.position.clone();
let onboardWalked = 0;

renderer.setAnimationLoop(() => {
  const now = performance.now();
  const rawDt = (now - lastFrameT) / 1000;
  lastFrameT = now;
  const dt = Math.min(rawDt, 0.05);
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const sub = dt / steps;
  // ESC-Menü pausiert die Simulation; Streaming/Rendering laufen weiter.
  if (!menu.isOpen) {
    if (boarding || touchdown) {
      // Während Einsteigen, Landen und Aussteigen bewegt sich niemand.
    } else if (mode === 'walk') {
      for (let i = 0; i < steps; i++) walker.update(sub, input);
    } else {
      // Notbremse: fehlen beim Anflug Blöcke in der Nähe, langsamer fliegen.
      flight.speedLimit = brakeLimit(manager.coveredRadius, flight.altitude);
      for (let i = 0; i < steps; i++) flight.update(sub, flightInput);
      if (flight.wantsLanding) {
        flight.wantsLanding = false;
        tryLand();
      }
    }
  }
  if (mode === 'walk') walker.applyToCamera(camera);
  else flight.applyToCamera(camera);
  if (boarding) updateBoarding(dt);
  if (touchdown) updateTouchdown(dt);
  if (!boarding && !touchdown) {
    // Am Ende einer Animation wechselte gerade der Modus: Kamera neu setzen.
    if (mode === 'flight') flight.applyToCamera(camera);
    else walker.applyToCamera(camera);
    updateFlightRig(dt);
    updateView(dt);
  }
  cockpit.show(mode === 'flight' && !thirdPerson && !touchdown);
  boardPrompt.style.display =
    mode === 'walk' && !boarding && !touchdown && !menu.isOpen && !invPanel.isOpen() && distanceToShip() <= BOARD_REACH_M
      ? 'block'
      : 'none';

  // Floating Origin: Rebasing (CPU float64), dann alles in den Render-Raum
  // verschieben. Kamera-Quaternion bleibt dabei unverändert (Translation).
  frame.update(camera.position);
  const originDist = frame.distanceTo(camera.position);
  originVec.set(frame.origin.x, frame.origin.y, frame.origin.z);
  worldRoot.position.copy(originVec).multiplyScalar(-1);
  camera.position.sub(originVec);

  const active = mode === 'walk' ? walker : flight;
  if (mode === 'walk' && !onboarding.isDone('move')) {
    onboardWalked += walker.position.distanceTo(onboardLastPos);
    if (onboardWalked > 4) onboarding.mark('move');
  }
  onboardLastPos.copy(walker.position);
  const alt = active.altitude;
  // Generation-Horizont: im Flug zuerst bauen, wo das Schiff gleich ist.
  const lead = mode === 'flight' ? flight.leadPoint(LEAD_S, LEAD_MAX_M, leadPos) : undefined;
  manager.update(active.position, lead);
  if (RINGS_ACTIVE) for (const m of ringManagers) m.update(active.position, lead);
  // Heightfield-LOD: Quadtree-Auswahl nach Kameradistanz (planet-lokal).
  planet.updateLod(active.position);
  fade.uVoxelFade.value = voxelFade(alt);
  // Ganz ausgeblendet: Zeichenaufrufe sparen (neu geladene Chunks verwirft der Shader).
  blockMaterial.visible = fade.uVoxelFade.value > 0;
  // Ringe blenden mit den 1-m-Blöcken aus: sonst läge ein grober Blockring um ein
  // glattes Zentrum (Fernsicht detaillierter als die Nähe, wirkt wie ein Krater).
  for (const m of ringMaterials) m.visible = params.has('ringdebug') || fade.uVoxelFade.value > 0;
  // Masking am Boden-Subpunkt (nicht an der Augenhöhe), damit Voxel-Abdeckung
  // und Heightfield-Ausschnitt auch im Anflug deckungsgleich bleiben.
  const dir = active.position.clone().normalize();
  const groundPoint = dir.multiplyScalar(world.groundRadiusAt(dir));
  const maskCenter = frame.toRender(groundPoint);
  holeCenter.value.copy(maskCenter);
  // Maske = lückenlose Voxel-Abdeckung, aber in der Metrik des Shaders:
  // coveredRadius ist Planar-Maß der Face-Grid-Ebene, planetMesh vergleicht
  // Sehnenlänge zum Bodenpunkt. Unumgerechnet frisst die Maske auf kleinen
  // Planeten einen Ring außerhalb der Abdeckung (Orbit: Sägezahn + Himmelsloch).
  // Zu klein ist harmlos (Voxel-Top verdeckt das Heightfield), zu groß nicht.
  const mask = maskRadii(
    radius,
    manager.playerRhoFromFaceCenter,
    maskCoverageM(manager.coveredRadius, RINGS_ACTIVE ? ringManagers.map((m) => m.coveredRadius) : []),
    BLEND_RING_M,
  );
  const maskRadius = params.has('nomask') ? 0 : mask.maskChordM;
  planet.updateMask(maskCenter, maskRadius, groundPoint, mask.blendChordM);
  // Felsen am Spawn begraben die Voxel-Oberfläche → ausblenden sobald der
  // Voxel-Nahbereich den Spawn erreicht; sonst auf dem Heightfield stehen lassen.
  if (landmarks) landmarks.rocks.visible = mask.maskChordM <= groundPoint.distanceTo(spawnGround);

  // Depth-Präzision (S4): Near-Plane mit der Höhe skalieren – mit near 0.1
  // wäre die Tiefenauflösung bei 30 km im Meterbereich (Z-Fighting/Jitter).
  camera.near = nearPlaneM(alt, thirdPerson && mode === 'flight');
  camera.updateProjectionMatrix();
  // Himmel: Kuppel auf die Kamera setzen, „Oben“ = Richtung vom Planetenmittelpunkt.
  sky.mesh.position.copy(camera.position);
  const upDir = camera.position.clone().sub(worldRoot.position).normalize();
  sky.setUp(upDir.x, upDir.y, upDir.z);
  sky.setAltitude(alt, radius);
  // Mit der Atmosphäre verschwindet auch der Dunst.
  const fogScale = (1 + alt / 50) / Math.max(1e-6, 1 - spaceFactor(alt));
  fog.near = params.has('nofog') ? 1e9 : 120 * fogScale;
  fog.far = params.has('nofog') ? 1e9 + 1 : fogFarBaseM(RINGS_ACTIVE) * fogScale;

  updateMining(dt);
  flightHud.update(mode === 'flight' && !menu.isOpen && !touchdown, flight.altitude, flight.velocity.length(), flight.approach, landingOk, Number.isFinite(flight.speedLimit));
  invUi.render(inv);
  invUi.tick(performance.now());
  updateScanPointer();

  const ms = manager.stats();
  hud.update(
    rawDt,
    {
      position: active.position,
      altitude: alt,
      onGround: mode === 'walk' ? walker.onGround : false,
      yaw: active.yaw,
      pitch: active.pitch,
    },
    seed,
    radius,
    mode === 'walk' ? input : flightInput,
    document.pointerLockElement === renderer.domElement,
    {
      chunks: ms.loaded,
      wanted: ms.wanted,
      edits: world.edits.size,
      queued: ms.queued,
      inFlight: ms.inFlight,
      genAvgMs: ms.genAvgMs,
      genMaxMs: ms.genMaxMs,
      builtPerSec: ms.builtPerSec,
      viewRadius: VIEW_RADIUS_M,
      rings: ringManagers
        .map((m, i) => {
          const s = m.stats();
          return `${RING_BANDS[i].step} m ${s.loaded}/${s.wanted}`;
        })
        .join('  ·  '),
      maskRadius,
      maskArcM: mask.arcM,
    },
    {
      mode,
      approach: flight.approach,
      originDist,
      rebases: frame.rebases,
      near: camera.near,
      zoneOn,
      preset: preset.label,
      saveError: saveStatus === 'error',
    },
  );
  renderer.render(scene, camera);
});
