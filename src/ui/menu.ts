import { dirToFaceUV, FACE_NAMES } from '../core/coordinates';

export interface MenuInfo {
  mode: 'walk' | 'flight';
  approach: boolean;
  seed: number;
  radius: number;
  position: { x: number; y: number; z: number };
  altitude: number;
  chunks: number;
  wanted: number;
  edits: number;
  rebases: number;
  originDist: number;
  near: number;
}

/**
 * ESC-Menü: wichtigste Infos + Steuerung + Link zur Games-Übersicht.
 * Die Simulation pausiert, solange das Menü offen ist (main.ts).
 */
export class Menu {
  private open = false;

  constructor(private readonly el: HTMLElement) {
    el.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'menu-resume') this.hide();
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(info: MenuInfo): void {
    const p = info.position;
    const f = dirToFaceUV(p);
    const modeLabel =
      info.mode === 'walk' ? 'Laufen' : info.approach ? 'Flug · Autolandung' : 'Flug';
    this.el.innerHTML = `
      <div class="menu-panel">
        <h1>VOXELVERSE</h1>
        <p class="menu-sub">Phase 0 · Spike S4 – Floating Origin</p>
        <div class="menu-grid">
          <span>Modus</span><span>${modeLabel}</span>
          <span>Seed / Radius</span><span>${info.seed} / ${info.radius} m</span>
          <span>Position</span><span>x ${p.x.toFixed(1)} · y ${p.y.toFixed(1)} · z ${p.z.toFixed(1)}</span>
          <span>Face</span><span>${FACE_NAMES[f.face]} · u ${f.u.toFixed(3)} · v ${f.v.toFixed(3)}</span>
          <span>Höhe über Grund</span><span>${info.altitude.toFixed(2)} m</span>
          <span>Chunks</span><span>${info.chunks}/${info.wanted} · Edits ${info.edits}</span>
          <span>Origin-Distanz</span><span>${info.originDist.toFixed(0)} m · Rebases ${info.rebases}</span>
          <span>Near-Plane</span><span>${info.near.toFixed(2)} m</span>
        </div>
        <h2>Steuerung</h2>
        <div class="menu-cols">
          <div>
            <h3>Laufen</h3>
            <p>WASD bewegen · Space springen · Shift sprinten<br>
            LMB abbauen · RMB setzen · <b>F Flug starten</b></p>
          </div>
          <div>
            <h3>Flug</h3>
            <p>W/S Schub in Blickrichtung · A/D seitlich<br>
            Space hoch · Shift runter · <b>L Autolandung zum Pad</b></p>
          </div>
        </div>
        <p class="menu-params">URL-Parameter: ?orbit=1 (Start im Orbit, 30 km) · ?seed=… · ?radius=… · ?edge=1 · ?rebase=…</p>
        <div class="menu-buttons">
          <button id="menu-resume" type="button">Weiter (Esc)</button>
          <a class="menu-link" href="../">Zur Games-Übersicht ↗</a>
        </div>
      </div>`;
    this.el.classList.remove('hidden');
    this.open = true;
  }

  hide(): void {
    this.el.classList.add('hidden');
    this.open = false;
  }
}
