import { dirToFaceUV, FACE_NAMES } from '../core/coordinates';
import type { Walker, WalkerInput } from '../player/walker';

const KEY_LABELS: [keyof WalkerInput, string][] = [
  ['forward', 'W'],
  ['left', 'A'],
  ['back', 'S'],
  ['right', 'D'],
  ['jump', 'Space'],
  ['sprint', 'Shift'],
];

export class Hud {
  private acc = 0;
  private frames = 0;
  private fps = 0;

  constructor(private readonly el: HTMLElement) {}

  update(
    dt: number,
    walker: Walker,
    seed: number,
    radius: number,
    input: WalkerInput,
    locked: boolean,
    stats: {
      chunks: number;
      wanted: number;
      edits: number;
      queued: number;
      inFlight: number;
      genAvgMs: number;
      genMaxMs: number;
      builtPerSec: number;
      viewRadius: number;
    },
  ): void {
    this.acc += dt;
    this.frames++;
    if (this.acc < 0.25) return;
    this.fps = Math.round(this.frames / this.acc);
    this.acc = 0;
    this.frames = 0;

    const p = walker.position;
    const f = dirToFaceUV({ x: p.x, y: p.y, z: p.z });
    const keys = KEY_LABELS.map(([k, label]) => `${label}${input[k] ? '+' : '-'}`).join(' ');
    this.el.textContent = [
      `FPS ${this.fps}`,
      `Pos planet-lokal  x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  z ${p.z.toFixed(1)}`,
      `Face ${FACE_NAMES[f.face]}  u ${f.u.toFixed(3)}  v ${f.v.toFixed(3)}`,
      `Höhe über Grund ${walker.altitude.toFixed(2)} m  ·  ${walker.onGround ? 'am Boden' : 'in der Luft'}`,
      `Seed ${seed}  ·  Radius ${radius} m`,
      `Maus-Lock ${locked ? 'ja' : 'nein'}  ·  yaw ${walker.yaw.toFixed(2)}  pitch ${walker.pitch.toFixed(2)}`,
      `Tasten  ${keys}`,
      `Chunks ${stats.chunks}/${stats.wanted}  ·  Edits ${stats.edits}  ·  Voxel-Radius ${stats.viewRadius} m`,
      `Worker  Queue ${stats.queued}  ·  inFlight ${stats.inFlight}  ·  ${stats.builtPerSec} Chunks/s`,
      `Gen ⌀ ${stats.genAvgMs.toFixed(1)} ms  ·  max ${stats.genMaxMs.toFixed(1)} ms  (Budget 10 ms/32³)`,
    ].join('\n');
  }
}
