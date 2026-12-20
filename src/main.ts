import * as THREE from 'three';
import { createTerrain } from './world/terrain';
import { buildPlanet } from './world/planetMesh';
import { buildLandmarks } from './world/landmarks';
import { Walker, type WalkerInput } from './player/walker';
import { Hud } from './ui/hud';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1337) >>> 0;
const radius = Math.min(5000, Math.max(200, Number(params.get('radius') ?? 1000)));
const segments = Math.min(256, Math.max(32, Number(params.get('res') ?? 128)));

const terrain = createTerrain(seed);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb8de);
scene.fog = new THREE.Fog(0x8fb8de, 250, 1600);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 50000);

const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
sun.position.set(3000, 4000, 2000);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xbdd7ff, 0x3d4a35, 0.9));

const spawnDir = new THREE.Vector3(0.2, 1, 0.1);
scene.add(buildPlanet(terrain, radius, segments));
scene.add(buildLandmarks(terrain, radius, spawnDir, seed));

const walker = new Walker(terrain, radius, spawnDir);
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
  hud.update(dt, walker, seed, radius, input, document.pointerLockElement === renderer.domElement);
  renderer.render(scene, camera);
});
