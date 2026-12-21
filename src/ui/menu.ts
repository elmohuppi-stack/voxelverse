import { dirToFaceUV, FACE_NAMES } from '../core/coordinates';
import { PRESETS, PRESET_ORDER, type PresetId } from '../world/presets';

export type SpawnId = 'surface' | 'orbit' | 'edge';

const SPAWNS: [SpawnId, string][] = [
  ['surface', 'Oberfläche'],
  ['orbit', 'Orbit (30 km)'],
  ['edge', 'Würfelkante'],
];

export interface MenuInfo {
  mode: 'walk' | 'flight';
  approach: boolean;
  preset: PresetId;
  spawn: SpawnId;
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

type TabId = 'menu' | 'welt' | 'controls' | 'params';

const TABS: [TabId, string][] = [
  ['menu', 'Menü'],
  ['welt', 'Welt'],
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
  private selPreset: PresetId = 'normal';
  private selSpawn: SpawnId = 'surface';

  constructor(private readonly el: HTMLElement) {
    el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.id === 'menu-resume') this.hide();
      const tab = target.closest<HTMLElement>('.menu-tab');
      if (tab?.dataset.tab) this.selectTab(tab.dataset.tab as TabId);
      const presetBtn = target.closest<HTMLElement>('[data-preset]');
      if (presetBtn?.dataset.preset) {
        this.selPreset = presetBtn.dataset.preset as PresetId;
        for (const b of this.el.querySelectorAll<HTMLElement>('[data-preset]')) {
          b.classList.toggle('active', b.dataset.preset === this.selPreset);
        }
      }
      const spawnBtn = target.closest<HTMLElement>('[data-spawn]');
      if (spawnBtn?.dataset.spawn) {
        this.selSpawn = spawnBtn.dataset.spawn as SpawnId;
        for (const b of this.el.querySelectorAll<HTMLElement>('[data-spawn]')) {
          b.classList.toggle('active', b.dataset.spawn === this.selSpawn);
        }
      }
      if (target.closest('#world-start')) this.startWorld();
    });
  }

  /** Weltwechsel: sauberer Start mit gewähltem Preset + Seed + Startpunkt (Reload). */
  private startWorld(): void {
    const input = this.el.querySelector<HTMLInputElement>('#world-seed');
    const seed = Number(input?.value ?? 1337) >>> 0;
    const p = new URLSearchParams();
    p.set('planet', this.selPreset);
    p.set('seed', String(seed));
    if (this.selSpawn === 'orbit') p.set('orbit', '1');
    else if (this.selSpawn === 'edge') p.set('edge', '1');
    location.search = `?${p.toString()}`;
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
    this.selPreset = info.preset;
    this.selSpawn = info.spawn;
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
              <span>Welt</span><span>${PRESETS[info.preset].label}</span>
              <span>Startpunkt</span><span>${SPAWNS.find(([id]) => id === info.spawn)?.[1] ?? info.spawn}</span>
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
          <section class="menu-pane${this.tab === 'welt' ? ' active' : ''}" data-pane="welt">
            <h3>Welt wählen</h3>
            <p class="menu-note">Der Testplanet ist klein und vollkommen glatt; Würfelkanten (rot) und Ecken (gelb) sind farbig markiert – ideal für Naht-Checks. F4 schaltet die Markierung um.</p>
            <div class="preset-row">
              ${PRESET_ORDER.map(
                (id) =>
                  `<button type="button" data-preset="${id}" class="preset-btn${id === this.selPreset ? ' active' : ''}">${PRESETS[id].label}</button>`,
              ).join('')}
            </div>
            <h3>Startpunkt</h3>
            <div class="preset-row">
              ${SPAWNS.map(
                ([id, label]) =>
                  `<button type="button" data-spawn="${id}" class="preset-btn${id === this.selSpawn ? ' active' : ''}">${label}</button>`,
              ).join('')}
            </div>
            <p class="menu-note">Orbit startet im Flugmodus (30 km) · Würfelkante spawnt 15 m vor einer Kante (Naht-Check) · Oberfläche = Laufmodus am Spawn.</p>
            <div class="world-seed-row">
              <label for="world-seed">Seed</label>
              <input id="world-seed" type="number" value="${info.seed}" min="0" step="1" />
              <button id="world-start" type="button">Welt starten</button>
            </div>
            <p class="menu-note">Wechsel lädt die Seite neu. Edits bleiben pro Welt gespeichert.</p>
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
              <li>F4 Kanten-/Ecken-Markierung (rot/gelb) ein/aus</li>
              <li>Esc Menü öffnen/schließen (Pause)</li>
            </ul>
          </section>
          <section class="menu-pane${this.tab === 'params' ? ' active' : ''}" data-pane="params">
            <h3>Start-Parameter</h3>
            <ul>
              <li><code>?planet=test</code> Testplanet (200 m, glatt, Kanten/Ecken farbig) · <code>?planet=small</code> 300 m · <code>?planet=normal</code> 1 km</li>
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