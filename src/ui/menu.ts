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

type TabId = 'menu' | 'controls' | 'params';

const TABS: [TabId, string][] = [
  ['menu', 'Menü'],
  ['controls', 'Steuerung'],
  ['params', 'URL-Parameter'],
];

/**
 * ESC-Menü: Tabs für Status, Steuerung und URL-Parameter.
 * Die Simulation pausiert, solange das Menü offen ist (main.ts).
 */
export class Menu {
  private open = false;
  private tab: TabId = 'menu';

  constructor(private readonly el: HTMLElement) {
    el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.id === 'menu-resume') this.hide();
      const tab = target.closest<HTMLElement>('.menu-tab');
      if (tab?.dataset.tab) this.selectTab(tab.dataset.tab as TabId);
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  private selectTab(tab: TabId): void {
    this.tab = tab;
    for (const btn of this.el.querySelectorAll<HTMLElement>('.menu-tab')) {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    }
    for (const pane of this.el.querySelectorAll<HTMLElement>('.menu-pane')) {
      pane.classList.toggle('active', pane.dataset.pane === tab);
    }
  }

  show(info: MenuInfo): void {
    const p = info.position;
    const f = dirToFaceUV(p);
    const modeLabel =
      info.mode === 'walk' ? 'Laufen' : info.approach ? 'Flug · Autolandung' : 'Flug';
    this.el.innerHTML = `
      <div class="menu-panel">
        <div class="menu-head">
          <div>
            <h1>VOXELVERSE</h1>
            <p class="menu-sub">Phase 0 · Spike S4 – Floating Origin</p>
          </div>
          <button id="menu-resume" type="button">Schließen (Esc)</button>
        </div>
        <div class="menu-tabs">
          ${TABS.map(
            ([id, label]) =>
              `<button class="menu-tab${id === this.tab ? ' active' : ''}" data-tab="${id}" type="button">${label}</button>`,
          ).join('')}
        </div>
        <div class="menu-body">
          <section class="menu-pane${this.tab === 'menu' ? ' active' : ''}" data-pane="menu">
            <p class="menu-note">Die Simulation pausiert, solange das Menü offen ist.</p>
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
            <div class="menu-buttons">
              <a class="menu-link" href="https://games.elmarhepp.de/">Zur Games-Übersicht ↗</a>
            </div>
          </section>
          <section class="menu-pane${this.tab === 'controls' ? ' active' : ''}" data-pane="controls">
            <h3>Laufen</h3>
            <ul>
              <li>WASD bewegen · Space springen · Shift sprinten</li>
              <li>LMB abbauen · RMB setzen</li>
              <li>F Flug starten (nur am Boden)</li>
            </ul>
            <h3>Flug</h3>
            <ul>
              <li>W/S Schub in Blickrichtung · A/D seitlich</li>
              <li>Space hoch · Shift runter</li>
              <li>L Autolandung zum Landepad</li>
            </ul>
            <h3>Allgemein</h3>
            <ul>
              <li>Klick ins Spiel: Maus fangen (Pointer-Lock)</li>
              <li>F3 Debug-HUD oben links ein/aus</li>
              <li>Esc Menü öffnen/schließen (Pause)</li>
            </ul>
          </section>
          <section class="menu-pane${this.tab === 'params' ? ' active' : ''}" data-pane="params">
            <h3>Start-Parameter</h3>
            <ul>
              <li><code>?seed=…</code> Welt-Seed (Standard 1337)</li>
              <li><code>?radius=…</code> Planetenradius in m (200–5000, Standard 1000)</li>
              <li><code>?orbit=1</code> Start im Orbit (30 km) · <code>?orbit=5000</code> eigene Höhe in m</li>
              <li><code>?edge=1</code> Spawn 15 m vor einer Würfelkante (Naht-Check)</li>
              <li><code>?rebase=…</code> Rebase-Schwelle in m (Standard 10 km)</li>
            </ul>
            <p class="menu-note">Parameter wirken nur beim Laden der Seite.</p>
          </section>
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