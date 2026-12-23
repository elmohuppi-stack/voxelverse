import { dirToFaceUV, FACE_NAMES } from '../core/coordinates';
import { classifyZone } from '../world/zoneOverlay';
import type { WalkerInput } from '../player/walker';
import type { FlightInput } from '../player/flight';

const ZONE_LABELS = { face: 'Fläche', edge: 'Kante', corner: 'Ecke' } as const;

const WALK_LABELS: [keyof WalkerInput, string][] = [
  ['forward', 'W'],
  ['left', 'A'],
  ['back', 'S'],
  ['right', 'D'],
  ['jump', 'Space'],
  ['sprint', 'Shift'],
];

const FLIGHT_LABELS: [keyof FlightInput, string][] = [
  ['forward', 'W'],
  ['left', 'A'],
  ['back', 'S'],
  ['right', 'D'],
  ['up', 'Space'],
  ['down', 'Shift'],
];

export interface HudPose {
  position: { x: number; y: number; z: number };
  altitude: number;
  onGround: boolean;
  yaw: number;
  pitch: number;
}

export interface HudFrameInfo {
  mode: 'walk' | 'flight';
  approach: boolean;
  originDist: number;
  rebases: number;
  near: number;
  zoneOn: boolean;
  preset: string;
  saveError: boolean;
}

export class Hud {
  private acc = 0;
  private frames = 0;
  private fps = 0;
  /** Längster Frame im aktuellen Messfenster (ms); sonst würden Ausreißer verschluckt. */
  private worstMs = 0;
  // Debug-HUD standardmäßig aus; F3 blendet es ein.
  private visible = false;

  constructor(private readonly el: HTMLElement) {
    el.classList.add('hidden');
  }

  toggle(): void {
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
  }

  update(
    dt: number,
    pose: HudPose,
    seed: number,
    radius: number,
    input: WalkerInput | FlightInput,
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
      maskRadius: number;
      /** Voxel-Abdeckung in Bogenmetern (maskMetric) – gegen `maskRadius` (Sehne). */
      maskArcM: number;
      /** Ringbänder, vorformatiert (geladen/gewünscht je Blockgröße). */
      rings?: string;
    },
    frame: HudFrameInfo,
  ): void {
    this.worstMs = Math.max(this.worstMs, dt * 1000);
    if (!this.visible) return;
    this.acc += dt;
    this.frames++;
    if (this.acc < 0.25) return;
    this.fps = Math.round(this.frames / this.acc);
    const worst = this.worstMs;
    this.acc = 0;
    this.frames = 0;
    this.worstMs = 0;

    const p = pose.position;
    const f = dirToFaceUV({ x: p.x, y: p.y, z: p.z });
    const zone = classifyZone({ x: p.x, y: p.y, z: p.z }, radius);
    const labels = frame.mode === 'walk' ? WALK_LABELS : FLIGHT_LABELS;
    const flags = input as unknown as Record<string, boolean>;
    const keys = labels.map(([k, label]) => `${label}${flags[k] ? '+' : '-'}`).join(' ');
    const modeLabel =
      frame.mode === 'walk' ? 'Laufen' : frame.approach ? 'Flug · Autolandung' : 'Flug';
    this.el.textContent = [
      `FPS ${this.fps}  ·  Frame max ${worst.toFixed(1)} ms${frame.saveError ? '  ·  SPEICHERN FEHLGESCHLAGEN (Speicher voll?)' : ''}`,
      `Modus ${modeLabel}  ·  F ${frame.mode === 'walk' ? 'startet Flug' : 'nur am Boden'}  ·  L Autolandung (Flug)`,
      `Pos planet-lokal  x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)}  z ${p.z.toFixed(1)}`,
      `Face ${FACE_NAMES[f.face]}  u ${f.u.toFixed(3)}  v ${f.v.toFixed(3)}`,
      `Zone ${ZONE_LABELS[zone.kind]}  ·  Kante ${zone.edgeDist.toFixed(1)} m  ·  Ecke ${zone.cornerDist.toFixed(1)} m  ·  Overlay ${frame.zoneOn ? 'an' : 'aus'} (F4)`,
      `Höhe über Grund ${pose.altitude.toFixed(2)} m  ·  ${pose.onGround ? 'am Boden' : 'in der Luft'}`,
      `Seed ${seed}  ·  Radius ${radius} m  ·  ${frame.preset}`,
      `Origin-Distanz ${frame.originDist.toFixed(0)} m  ·  Rebases ${frame.rebases}  ·  Near ${frame.near.toFixed(2)} m`,
      `Maus-Lock ${locked ? 'ja' : 'nein'}  ·  yaw ${pose.yaw.toFixed(2)}  pitch ${pose.pitch.toFixed(2)}`,
      `Tasten  ${keys}`,
      `Chunks ${stats.chunks}/${stats.wanted}  ·  Edits ${stats.edits}  ·  Voxel-Radius ${stats.viewRadius} m  ·  Maske ${stats.maskRadius.toFixed(0)} m (Sehne)  ·  Bogen ${stats.maskArcM.toFixed(0)} m`,
      `Ringe ${stats.rings ?? '–'}`,
      `Worker  Queue ${stats.queued}  ·  inFlight ${stats.inFlight}  ·  ${stats.builtPerSec} Chunks/s`,
      `Gen ⌀ ${stats.genAvgMs.toFixed(1)} ms  ·  max ${stats.genMaxMs.toFixed(1)} ms  (Budget 10 ms/32³)`,
    ].join('\n');
  }
}
