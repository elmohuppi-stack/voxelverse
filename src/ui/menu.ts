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

type ViewId = 'main' | 'new' | 'status' | 'controls' | 'params';

const TILES: [ViewId, string][] = [
  ['new', 'Neue Welt'],
  ['status', 'Status'],
  ['controls', 'Steuerung'],
  ['params', 'URL-Parameter'],
];

const CONTROLS: [string, string, string][] = [
  ['Laufen', 'WASD', 'Bewegen'],
  ['Laufen', 'Space', 'Springen'],
  ['Laufen', 'Shift', 'Sprinten'],
  ['Laufen', 'Linke Maustaste', 'Abbauen'],
  ['Laufen', 'Rechte Maustaste', 'Block setzen'],
  ['Laufen', 'F', 'Flug starten (nur am Boden)'],
  ['Flug', 'W / S', 'Schub vor/zurück (Blickrichtung)'],
  ['Flug', 'A / D', 'Schub seitlich'],
  ['Flug', 'Space / Shift', 'Hoch / runter'],
  ['Flug', 'L', 'Autolandung zum Landepad'],
  ['Allgemein', 'Klick ins Spiel', 'Maus fangen (Pointer-Lock)'],
  ['Allgemein', 'F3', 'Debug-HUD oben links ein/aus'],
  ['Allgemein', 'F4', 'Kanten-/Ecken-Markierung (rot/gelb) ein/aus'],
  ['Allgemein', 'Esc', 'Menü öffnen/schließen (Pause)'],
];

const PARAMS: [string, string][] = [
  ['?planet=test', 'Testplanet (200 m, glatt, Kanten/Ecken farbig)'],
  ['?planet=small', 'Kleine Welt (300 m)'],
  ['?planet=normal', 'Standardwelt (1 km)'],
  ['?seed=…', 'Welt-Seed (Standard 1337)'],
  ['?radius=…', 'Planetenradius in m (200–5000, Standard 1000)'],
  ['?orbit=1', 'Start im Orbit (30 km) · ?orbit=5000 = eigene Höhe in m'],
  ['?edge=1', 'Spawn 15 m vor einer Würfelkante (Naht-Check)'],
  ['?rebase=…', 'Rebase-Schwelle in m (Standard 10 km)'],
];

/**
 * ESC-Menü im ELMOCraft-Stil: Hauptmenü mit großem Weiterspielen-Knopf und
 * Kacheln, darunter Unterseiten (Neue Welt / Status / Steuerung / URL-Parameter)
 * mit „‹ Zurück“. Die Simulation pausiert, solange das Menü offen ist (main.ts).
 */
export class Menu {
  private open = false;
  private view: ViewId = 'main';
  private selPreset: PresetId = 'normal';
  private selSpawn: SpawnId = 'surface';

  constructor(private readonly el: HTMLElement) {
    el.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('#menu-resume, #menu-continue')) this.hide();
      const go = target.closest<HTMLElement>('[data-go]');
      if (go?.dataset.go) this.selectView(go.dataset.go as ViewId);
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

  private selectView(view: ViewId): void {
    this.view = view;
    for (const pane of this.el.querySelectorAll<HTMLElement>('.menu-view')) {
      pane.classList.toggle('active', pane.dataset.view === view);
    }
  }

  show(info: MenuInfo): void {
    this.selPreset = info.preset;
    this.selSpawn = info.spawn;
    this.view = 'main';
    const p = info.position;
    const f = dirToFaceUV(p);
    const modeLabel =
      info.mode === 'walk' ? 'Laufen' : info.approach ? 'Flug · Autolandung' : 'Flug';
    const spawnLabel = SPAWNS.find(([id]) => id === info.spawn)?.[1] ?? info.spawn;
    const viewHtml = (id: ViewId, inner: string): string =>
      `<section class="menu-view${id === this.view ? ' active' : ''}" data-view="${id}">${inner}</section>`;
    const backHtml = (title: string): string =>
      `<div class="menu-vhead"><button class="menu-back" data-go="main" type="button">‹ Zurück</button><h3>${title}</h3></div>`;
    this.el.innerHTML = `
      <div class="menu-panel">
        <div class="menu-head">
          <div>
            <h1>VOXELVERSE</h1>
            <p class="menu-sub">Phase 0 · Spike S4 – Floating Origin</p>
          </div>
          <button id="menu-resume" type="button">Schließen (Esc)</button>
        </div>
        <div class="menu-body">
          ${viewHtml(
            'main',
            `
            <button id="menu-continue" class="menu-big" type="button">
              Weiterspielen
              <span class="menu-big-meta">${PRESETS[info.preset].label} · Seed ${info.seed} · ${modeLabel}</span>
            </button>
            <div class="menu-tiles">
              ${TILES.map(([id, label]) => `<button class="menu-tile" data-go="${id}" type="button">${label}</button>`).join('')}
              <a class="menu-tile wide home" href="https://games.elmarhepp.de/">Zur Spieleübersicht ↗</a>
            </div>`,
          )}
          ${viewHtml(
            'new',
            `
            ${backHtml('Neue Welt')}
            <p class="menu-note">Der Testplanet ist klein und vollkommen glatt; Würfelkanten (rot) und Ecken (gelb) sind farbig markiert – ideal für Naht-Checks. F4 schaltet die Markierung um.</p>
            <h4>Welt wählen</h4>
            <div class="preset-row">
              ${PRESET_ORDER.map(
                (id) =>
                  `<button type="button" data-preset="${id}" class="preset-btn${id === this.selPreset ? ' active' : ''}">${PRESETS[id].label}</button>`,
              ).join('')}
            </div>
            <h4>Startpunkt</h4>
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
            <p class="menu-note">Wechsel lädt die Seite neu. Edits bleiben pro Welt gespeichert.</p>`,
          )}
          ${viewHtml(
            'status',
            `
            ${backHtml('Status')}
            <p class="menu-note">Die Simulation pausiert, solange das Menü offen ist.</p>
            <div class="menu-grid">
              <span>Modus</span><span>${modeLabel}</span>
              <span>Welt</span><span>${PRESETS[info.preset].label}</span>
              <span>Startpunkt</span><span>${spawnLabel}</span>
              <span>Seed / Radius</span><span>${info.seed} / ${info.radius} m</span>
              <span>Position</span><span>x ${p.x.toFixed(1)} · y ${p.y.toFixed(1)} · z ${p.z.toFixed(1)}</span>
              <span>Face</span><span>${FACE_NAMES[f.face]} · u ${f.u.toFixed(3)} · v ${f.v.toFixed(3)}</span>
              <span>Höhe über Grund</span><span>${info.altitude.toFixed(2)} m</span>
              <span>Chunks</span><span>${info.chunks}/${info.wanted} · Edits ${info.edits}</span>
              <span>Origin-Distanz</span><span>${info.originDist.toFixed(0)} m · Rebases ${info.rebases}</span>
              <span>Near-Plane</span><span>${info.near.toFixed(2)} m</span>
            </div>`,
          )}
          ${viewHtml(
            'controls',
            `
            ${backHtml('Steuerung')}
            <table class="menu-keys">
              ${CONTROLS.map(
                ([group, key, desc], i) =>
                  `${i === 0 || CONTROLS[i - 1][0] !== group ? `<tr class="menu-keys-group"><td colspan="2">${group}</td></tr>` : ''}<tr><td>${key}</td><td>${desc}</td></tr>`,
              ).join('')}
            </table>`,
          )}
          ${viewHtml(
            'params',
            `
            ${backHtml('URL-Parameter')}
            <table class="menu-keys">
              ${PARAMS.map(([param, desc]) => `<tr><td><code>${param}</code></td><td>${desc}</td></tr>`).join('')}
            </table>
            <p class="menu-note menu-note-tail">Parameter wirken nur beim Laden der Seite. Schneller zum Ziel: „Neue Welt“ im Menü.</p>`,
          )}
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
