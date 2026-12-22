import * as THREE from 'three';
import { faceUVToDir } from './core/coordinates';
import { maskRadii } from './core/maskMetric';
import { FloatingOrigin, REBASE_THRESHOLD_M } from './core/floatingOrigin';
import { createTerrain } from './world/terrain';
import { buildPlanet } from './world/planetMesh';
import { buildSky } from './world/sky';
import { buildLandmarks } from './world/landmarks';
import { parsePreset } from './world/presets';
import { applyZoneOverlay, createZoneUniforms } from './world/zoneOverlay';
import { VoxelWorld, STONE, AIR, BEDROCK, BUILD_HEADROOM, ORE, WORKBENCH, saveKeyFor } from './voxel/world';
import { Inventory, RECIPES } from './game/inventory';
import { relativeBearing, scanBlocks } from './game/scanner';
import { createInventoryUi } from './ui/inventoryUi';
import { ChunkManager, VIEW_RADIUS_M } from './voxel/manager';
import { createBackend, SyncBackend } from './voxel/chunkBackend';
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
// Speicherung pro Welt (Seed + Radius). Alter Preset-Key bleibt als Fallback lesbar.
const SAVE_KEY = saveKeyFor(seed, radius);
// Reichweite für Abbauen/Bauen (m, Abstand Kamera → Treffer).
const REACH_M = 6;
const segments = Math.min(256, Math.max(32, Number(params.get('res') ?? 128)));
// Stitching: Breite des Heightfield-Blend-Rings am Rand der Voxel-Abdeckung,
// in Bogenmetern (maskRadii rechnet sie in Sehnenlänge für das Uniform um).
const BLEND_RING_M = 24;
// S4: ?orbit=1 startet im Orbit (30 km), ?orbit=5000 mit eigener Höhe;
// ?rebase=… überschreibt die Rebase-Schwelle (Spec-Richtwert 10 km, messen).
const orbitParam = params.get('orbit');
const orbitAlt = orbitParam !== null && Number(orbitParam) >= 100 ? Number(orbitParam) : 30000;
const rebaseThreshold = Math.max(100, Number(params.get('rebase')) || REBASE_THRESHOLD_M);
// Startpunkt für die Welt-Auswahl im ESC-Menü (Oberfläche / Orbit / Würfelkante).
const spawn: SpawnId = params.has('orbit') ? 'orbit' : params.has('edge') ? 'edge' : 'surface';

const terrain = createTerrain(seed, preset.flat);
const world = new VoxelWorld(radius, terrain);
const inv = new Inventory();
const invUi = createInventoryUi(document.getElementById('inv')!);
let craftOpen = false;
// Start-Vorrat; ein gespeichertes Inventar ersetzt ihn beim Laden.
inv.add(STONE, 32);
{
  // Legacy-Fallback: alter Preset-Key; loadEdits prüft Seed/Radius/Version selbst.
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(preset.saveKey);
  } catch {
    raw = null;
  }
  if (raw && world.loadEdits(raw)) {
    try {
      inv.fromJSON((JSON.parse(raw) as { inventory?: unknown }).inventory);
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
    localStorage.setItem(SAVE_KEY, world.serialize({ inventory: inv.toJSON() }));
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
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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

const planet = buildPlanet(terrain, radius, segments, zone);
worldRoot.add(planet.group);
// Testplanet bleibt merkmalslos (glatt) – Landmarks würden Nähte verdecken.
const landmarks = preset.landmarks
  ? buildLandmarks(terrain, radius, spawnDir, seed, (dir) => world.groundRadiusAt(dir))
  : null;
if (landmarks) worldRoot.add(landmarks.group);
const spawnDirN = spawnDir.clone().normalize();
const spawnGround = spawnDirN.clone().multiplyScalar(world.groundRadiusAt(spawnDirN));

const blockMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  metalness: 0,
  map: createBlockAtlas(),
});
applyZoneOverlay(blockMaterial, zone);
// ?sync=1: synchrone Chunk-Generierung statt Worker (Headless-Checks/Debug).
const backend = params.has('sync')
  ? new SyncBackend(seed, radius, preset.flat)
  : createBackend(seed, radius, preset.flat);
const manager = new ChunkManager(world, world.grid, worldRoot, backend, blockMaterial);
// Voxel-Kollision: Wände, Stufen (≤ 1 Block), Decken und Stütze unter Tunneln.
const walker = new Walker((dir) => world.groundRadiusAt(dir), radius, spawnDir, {
  supportRadius: (p) => world.supportRadius(p),
  solidAt: (p) => world.solidAt(p),
});
const flight = new Flight((dir) => world.groundRadiusAt(dir), radius);
const hud = new Hud(document.getElementById('hud')!);
const menu = new Menu(document.getElementById('menu')!);
const hint = document.getElementById('hint')!;
let menuOpenedAt = 0;

const HINT_WALK =
  'Klicken für Maussteuerung · WASD laufen · Space springen · Shift sprinten · LMB abbauen · RMB setzen · 1–9 Slot · C Rezepte · G Scan · F Flug starten';
const HINT_FLIGHT =
  'Klicken für Maussteuerung · WASD fliegen · Space hoch · Shift runter · L Autolandung zum Landepad';

let mode: 'walk' | 'flight' = 'walk';
if (params.has('orbit')) {
  flight.startInOrbit(spawnDir, orbitAlt, walker.yaw);
  mode = 'flight';
}
hint.textContent = mode === 'walk' ? HINT_WALK : HINT_FLIGHT;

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
  clearInputs();
  hint.textContent = next === 'walk' ? HINT_WALK : HINT_FLIGHT;
}

function openMenu(): void {
  const active = mode === 'walk' ? walker : flight;
  const ms = manager.stats();
  menu.show({
    mode,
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
  if (e.code === 'F4') {
    zoneOn = !zoneOn;
    zone.uZoneMix.value = zoneOn ? 1 : 0;
    e.preventDefault();
    return;
  }
  if (menu.isOpen) return;
  if (e.code === 'KeyF' && mode === 'walk') {
    flight.takeoff(walker.position, walker.yaw, walker.pitch);
    setMode('flight');
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyL' && mode === 'flight') {
    flight.beginApproach(spawnDir);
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
  else if (!menu.isOpen) openMenu();
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  if (mode === 'walk') walker.look(e.movementX, e.movementY, 0.0022);
  else flight.look(e.movementX, e.movementY, 0.0022);
});

const raycaster = new THREE.Raycaster();
const CENTER = new THREE.Vector2(0, 0);

/** Werkbank innerhalb von 3 Blöcken um den Spieler? */
function nearWorkbench(): boolean {
  const c = cellAt(world.grid, walker.position);
  for (let dk = -3; dk <= 3; dk++)
    for (let di = -3; di <= 3; di++)
      for (let dj = -3; dj <= 3; dj++)
        if (world.getBlock(c.face, c.i + di, c.j + dj, c.k + dk) === WORKBENCH) return true;
  return false;
}

/** Item-Tasten: 1–9 wählen den Slot, im Rezeptfenster herstellen; C Rezepte; G Scan. */
function handleItemKey(code: string): boolean {
  const digit = /^Digit([1-9])$/.exec(code);
  if (digit) {
    const n = Number(digit[1]) - 1;
    if (craftOpen) {
      const recipe = RECIPES[n];
      if (recipe && nearWorkbench() && recipe.needsWorkbench && inv.craft(recipe)) scheduleSave();
    } else {
      inv.select(n);
    }
    return true;
  }
  if (code === 'KeyC') {
    craftOpen = !craftOpen;
    return true;
  }
  if (code === 'KeyG') {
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

function editTarget(place: boolean): void {
  raycaster.setFromCamera(CENTER, camera);
  const hits = raycaster.intersectObjects([...manager.meshes.values()], false);
  const hit = hits[0];
  if (!hit || !hit.face) return;
  if (hit.distance > REACH_M) return;
  const offset = place ? 0.5 : -0.5;
  const p = hit.point.clone().addScaledVector(hit.face.normal, offset);
  // Trefferpunkt ist Render-Raum (origin-rebased) → zurück nach planet-lokal.
  p.x += frame.origin.x;
  p.y += frame.origin.y;
  p.z += frame.origin.z;
  const cell = cellAt(world.grid, p);
  if (place) {
    // Bauhöhe begrenzt: nur Höhen, die das Streaming und die Stütze abdeckt.
    if (cell.k > world.surfaceK(cell.face, cell.i, cell.j) + BUILD_HEADROOM) return;
    // Nicht in den Spieler hinein bauen.
    const pc = cellAt(world.grid, walker.position);
    if (pc.face === cell.face && pc.i === cell.i && pc.j === cell.j) {
      const feetK = Math.floor(walker.position.length() - radius);
      if (cell.k >= feetK && cell.k <= feetK + 1) return;
    }
  }
  // Bedrock ist unzerstörbar: Abbauen verweigern, Bauen darauf bleibt erlaubt.
  if (!place && world.getBlock(cell.face, cell.i, cell.j, cell.k) === BEDROCK) return;
  // Platzieren braucht einen Block im gewählten Slot; Abbauen legt ihn ins Inventar.
  const placeId = inv.selectedBlock;
  if (place && (placeId === AIR || inv.count(placeId) < 1)) return;
  const mined = place ? AIR : world.getBlock(cell.face, cell.i, cell.j, cell.k);
  world.setBlock(cell.face, cell.i, cell.j, cell.k, place ? placeId : AIR);
  if (place) inv.take(placeId);
  else inv.add(mined);
  manager.remeshAround(cell.face, cell.i, cell.j, cell.k);
  scheduleSave();
}

document.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== renderer.domElement || mode !== 'walk') return;
  if (e.button === 0) editTarget(false);
  if (e.button === 2) editTarget(true);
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
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const rawDt = (now - lastFrameT) / 1000;
  lastFrameT = now;
  const dt = Math.min(rawDt, 0.05);
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const sub = dt / steps;
  // ESC-Menü pausiert die Simulation; Streaming/Rendering laufen weiter.
  if (!menu.isOpen) {
    if (mode === 'walk') {
      for (let i = 0; i < steps; i++) walker.update(sub, input);
    } else {
      for (let i = 0; i < steps; i++) flight.update(sub, flightInput);
      if (flight.landed) {
        flight.landingFeet(walker.position);
        walker.velocity.set(0, 0, 0);
        walker.yaw = flight.yaw;
        walker.pitch = flight.pitch;
        walker.onGround = true;
        setMode('walk');
      }
    }
  }
  if (mode === 'walk') walker.applyToCamera(camera);
  else flight.applyToCamera(camera);

  // Floating Origin: Rebasing (CPU float64), dann alles in den Render-Raum
  // verschieben. Kamera-Quaternion bleibt dabei unverändert (Translation).
  frame.update(camera.position);
  const originDist = frame.distanceTo(camera.position);
  originVec.set(frame.origin.x, frame.origin.y, frame.origin.z);
  worldRoot.position.copy(originVec).multiplyScalar(-1);
  camera.position.sub(originVec);

  const active = mode === 'walk' ? walker : flight;
  const alt = active.altitude;
  manager.update(active.position);
  // Masking am Boden-Subpunkt (nicht an der Augenhöhe), damit Voxel-Abdeckung
  // und Heightfield-Ausschnitt auch im Anflug deckungsgleich bleiben.
  const dir = active.position.clone().normalize();
  const groundPoint = dir.multiplyScalar(world.groundRadiusAt(dir));
  const maskCenter = frame.toRender(groundPoint);
  // Maske = lückenlose Voxel-Abdeckung, aber in der Metrik des Shaders:
  // coveredRadius ist Planar-Maß der Face-Grid-Ebene, planetMesh vergleicht
  // Sehnenlänge zum Bodenpunkt. Unumgerechnet frisst die Maske auf kleinen
  // Planeten einen Ring außerhalb der Abdeckung (Orbit: Sägezahn + Himmelsloch).
  // Zu klein ist harmlos (Voxel-Top verdeckt das Heightfield), zu groß nicht.
  const mask = maskRadii(radius, manager.playerRhoFromFaceCenter, manager.coveredRadius, BLEND_RING_M);
  const maskRadius = params.has('nomask') ? 0 : mask.maskChordM;
  planet.updateMask(maskCenter, maskRadius, groundPoint, mask.blendChordM);
  // Felsen am Spawn begraben die Voxel-Oberfläche → ausblenden sobald der
  // Voxel-Nahbereich den Spawn erreicht; sonst auf dem Heightfield stehen lassen.
  if (landmarks) landmarks.rocks.visible = mask.maskChordM <= groundPoint.distanceTo(spawnGround);

  // Depth-Präzision (S4): Near-Plane mit der Höhe skalieren – mit near 0.1
  // wäre die Tiefenauflösung bei 30 km im Meterbereich (Z-Fighting/Jitter).
  camera.near = Math.max(0.1, alt * 0.02);
  camera.updateProjectionMatrix();
  // Himmel: Kuppel auf die Kamera setzen, „Oben“ = Richtung vom Planetenmittelpunkt.
  sky.mesh.position.copy(camera.position);
  const upDir = camera.position.clone().sub(worldRoot.position).normalize();
  sky.setUp(upDir.x, upDir.y, upDir.z);
  const fogScale = 1 + alt / 50;
  fog.near = params.has('nofog') ? 1e9 : 120 * fogScale;
  fog.far = params.has('nofog') ? 1e9 + 1 : 205 * fogScale;

  invUi.render(inv, craftOpen && mode === 'walk', mode === 'walk' && nearWorkbench());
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
