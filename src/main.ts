import * as THREE from 'three';
import { faceUVToDir, scale } from './core/coordinates';
import { createTerrain } from './world/terrain';
import { buildPlanet } from './world/planetMesh';
import { buildLandmarks } from './world/landmarks';
import { VoxelWorld, STONE, AIR } from './voxel/world';
import { ChunkManager, VIEW_RADIUS_M } from './voxel/manager';
import { createBackend } from './voxel/chunkBackend';
import { createBlockAtlas } from './voxel/blockTextures';
import { cellAt } from './voxel/faceGrid';
import { Walker, type WalkerInput } from './player/walker';
import { Hud } from './ui/hud';

const SAVE_KEY = 'voxelverse-s2-v1';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1337) >>> 0;
const radius = Math.min(5000, Math.max(200, Number(params.get('radius') ?? 1000)));
const segments = Math.min(256, Math.max(32, Number(params.get('res') ?? 128)));

const terrain = createTerrain(seed);
const world = new VoxelWorld(radius, terrain);
const saved = localStorage.getItem(SAVE_KEY);
if (saved) world.loadEdits(saved);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb8de);
// Fog-Ende knapp hinter dem Sichtradius (S3: 200 m), damit die Streaming-Grenze unsichtbar ist.
scene.fog = new THREE.Fog(0x8fb8de, 120, 205);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 50000);

const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
sun.position.set(3000, 4000, 2000);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xbdd7ff, 0x3d4a35, 0.9));

// ?edge=1 spawnt 15 m vor einer Würfelkante, um den Naht-Check abzukürzen.
const edgeDir = faceUVToDir(2, 0.985, 0);
const spawnDir = params.has('edge')
  ? new THREE.Vector3(edgeDir.x, edgeDir.y, edgeDir.z)
  : new THREE.Vector3(0.2, 1, 0.1);
const planet = buildPlanet(terrain, radius, segments);
scene.add(planet.group);
scene.add(buildLandmarks(terrain, radius, spawnDir, seed));

const blockMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  metalness: 0,
  map: createBlockAtlas(),
});
const manager = new ChunkManager(world, world.grid, scene, createBackend(seed, radius), blockMaterial);
const walker = new Walker((dir) => world.groundRadiusAt(dir), radius, spawnDir);
const hud = new Hud(document.getElementById('hud')!);
const hint = document.getElementById('hint')!;

const input: WalkerInput = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
  sprint: false,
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

addEventListener('keydown', (e) => {
  const key = KEY_MAP[e.code];
  if (key) {
    input[key] = true;
    e.preventDefault();
  }
});
addEventListener('keyup', (e) => {
  const key = KEY_MAP[e.code];
  if (key) input[key] = false;
});

renderer.domElement.addEventListener('click', () => {
  renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  hint.classList.toggle('hidden', document.pointerLockElement === renderer.domElement);
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === renderer.domElement) {
    walker.look(e.movementX, e.movementY, 0.0022);
  }
});

const raycaster = new THREE.Raycaster();
const CENTER = new THREE.Vector2(0, 0);
let saveTimer = 0;

function scheduleSave(): void {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => localStorage.setItem(SAVE_KEY, world.serialize()), 400);
}

function editTarget(place: boolean): void {
  raycaster.setFromCamera(CENTER, camera);
  const hits = raycaster.intersectObjects([...manager.meshes.values()], false);
  const hit = hits[0];
  if (!hit || !hit.face) return;
  const offset = place ? 0.5 : -0.5;
  const p = hit.point.clone().addScaledVector(hit.face.normal, offset);
  const cell = cellAt(world.grid, p);
  if (place) {
    // Nicht in den Spieler hinein bauen.
    const pc = cellAt(world.grid, walker.position);
    if (pc.face === cell.face && pc.i === cell.i && pc.j === cell.j) {
      const feetK = Math.floor(walker.position.length() - radius);
      if (cell.k >= feetK && cell.k <= feetK + 1) return;
    }
  }
  world.setBlock(cell.face, cell.i, cell.j, cell.k, place ? STONE : AIR);
  manager.remeshAround(cell.face, cell.i, cell.j, cell.k);
  scheduleSave();
}

document.addEventListener('mousedown', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  if (e.button === 0) editTarget(false);
  if (e.button === 2) editTarget(true);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) walker.update(sub, input);
  walker.applyToCamera(camera);
  manager.update(scale(walker.position, 1));
  // Heightfield im Voxel-Nahbereich ausblenden (Masking), Radius < Voxel-Abdeckung.
  planet.updateMask(walker.position, VIEW_RADIUS_M);
  const ms = manager.stats();
  hud.update(dt, walker, seed, radius, input, document.pointerLockElement === renderer.domElement, {
    chunks: ms.loaded,
    wanted: ms.wanted,
    edits: world.edits.size,
    queued: ms.queued,
    inFlight: ms.inFlight,
    genAvgMs: ms.genAvgMs,
    genMaxMs: ms.genMaxMs,
    builtPerSec: ms.builtPerSec,
    viewRadius: VIEW_RADIUS_M,
  });
  renderer.render(scene, camera);
});
