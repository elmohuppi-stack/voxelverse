import { Inventory, INV_SLOTS, HOTBAR_SIZE, ITEM_NAMES, RECIPES, type Recipe, type Stack } from '../game/inventory';
import { ITEM_BLUEPRINT } from '../game/story';
import { clickStack, findRecipe, takeResult, type Grid } from '../game/crafting';

/**
 * Minecraft-Stil: Inventar (2×2 Herstellen) mit Taste I und Werkbank (3×3) per Rechtsklick
 * auf eine Werkbank. Rechts das Rezeptbuch: ein Klick auf ein Rezept füllt das Raster aus
 * dem Bestand. Stapel werden mit der Maus aufgenommen, abgelegt und geteilt.
 * Der Mauszeiger ist frei, solange das Fenster offen ist (main.ts gibt den Pointer-Lock ab).
 */
export interface InventoryPanelDeps {
  inv: Inventory;
  /** Nach jeder Änderung am Inventar (für Speichern). */
  onChange(): void;
  /** Nach erfolgreichem Herstellen (Ton, Onboarding). */
  onCraft(): void;
}

export interface InventoryPanel {
  openInventory(): void;
  openTable(): void;
  close(): void;
  isOpen(): boolean;
}

const CELL = 44;
const SLOT = CELL - 4;

/** Lange Namen passen nicht in ein Slot-Feld und werden zweizeilig getrennt. */
const SLOT_NAMES: Record<string, string> = {
  Werkbank: 'Werk-\nbank',
  Spitzhacke: 'Spitz-\nhacke',
  Schaufel: 'Schau-\nfel',
  Blaupause: 'Blau-\npause',
};
const slotName = (id: number): string => {
  const name = ITEM_NAMES[id] ?? '?';
  return SLOT_NAMES[name] ?? name;
};

export function createInventoryPanel(root: HTMLElement, deps: InventoryPanelDeps): InventoryPanel {
  const { inv } = deps;
  const el = document.createElement('div');
  el.id = 'inventory-panel';
  el.style.cssText =
    'position:fixed;inset:0;background:rgba(0,0,0,0.45);display:none;align-items:center;' +
    'justify-content:center;z-index:30;font:13px/1.4 system-ui,sans-serif;color:#222';
  const box = document.createElement('div');
  box.style.cssText =
    'background:#c6c6c6;border:3px solid #fff;border-right-color:#555;border-bottom-color:#555;' +
    'padding:14px;position:relative;user-select:none;width:max-content;max-width:94vw;box-sizing:border-box;' +
    'display:flex;flex-wrap:wrap;gap:16px;max-height:94vh;overflow:auto';
  el.append(box);
  root.append(el);

  const cursorEl = document.createElement('div');
  cursorEl.style.cssText =
    `position:fixed;pointer-events:none;z-index:31;display:none;width:${SLOT}px;height:${SLOT}px;` +
    'transform:translate(-50%,-50%);align-items:center;justify-content:center;font-size:10px;' +
    'text-align:center;line-height:1.05;border:2px solid #000;color:#fff;text-shadow:1px 1px #000';
  root.append(cursorEl);

  let open = false;
  let mode: 'inv' | 'table' = 'inv';
  let grid: Grid = [];
  let cursor: Stack | null = null;

  const ctx = () => ({ workbench: mode === 'table', blueprint: inv.count(ITEM_BLUEPRINT) > 0 });
  const hue = (id: number) => `hsl(${(id * 67) % 360} 40% 42%)`;

  function makeSlot(s: Stack | null, onClick: (btn: 'left' | 'right') => void, size = SLOT): HTMLElement {
    const d = document.createElement('div');
    d.style.cssText =
      `width:${size}px;height:${size}px;box-sizing:border-box;position:relative;cursor:pointer;` +
      'background:#8b8b8b;border:2px solid;border-color:#373737 #fff #fff #373737;' +
      'display:flex;align-items:center;justify-content:center;font-size:10px;text-align:center;' +
      'line-height:1.05;overflow:hidden;color:#fff;text-shadow:1px 1px #000';
    if (s) {
      d.style.background = hue(s.id);
      const label = document.createElement('span');
      label.textContent = slotName(s.id);
      // Bei Mengenangabe etwas höher, damit die Zahl den Namen nicht verdeckt.
      label.style.cssText = `white-space:pre-line;padding-bottom:${s.n > 1 ? 8 : 0}px`;
      d.append(label);
      if (s.n > 1) {
        const n = document.createElement('span');
        n.textContent = String(s.n);
        n.style.cssText = 'position:absolute;right:3px;bottom:1px;font-weight:700;font-size:12px';
        d.append(n);
      }
    }
    d.addEventListener('mousedown', (e) => {
      e.preventDefault();
      onClick(e.button === 2 ? 'right' : 'left');
    });
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    return d;
  }

  function changed(): void {
    paint();
    deps.onChange();
  }

  /** Rezept-Kachel: nur verfügbar, wenn Ort und Blaupause passen; grau, wenn Zutaten fehlen. */
  function recipeAvailable(r: Recipe): boolean {
    return (!r.needsWorkbench || mode === 'table') && (!r.requiresBlueprint || inv.count(ITEM_BLUEPRINT) > 0);
  }
  function hasIngredients(r: Recipe): boolean {
    return r.inputs.every(([id, n]) => inv.count(id) + gridCount(id) >= n);
  }
  function gridCount(id: number): number {
    return grid.reduce((a, s) => (s && s.id === id ? a + s.n : a), 0);
  }

  /** Raster leeren (Inhalt zurück ins Inventar), dann die Zutaten aus dem Bestand einlegen. */
  function fillFromRecipe(r: Recipe): void {
    if (!recipeAvailable(r) || !hasIngredients(r)) return;
    for (let j = 0; j < grid.length; j++) {
      const s = grid[j];
      if (s) inv.add(s.id, s.n);
      grid[j] = null;
    }
    for (const [id, n] of r.inputs) {
      const slot = grid.findIndex((s) => s === null);
      if (slot < 0 || !inv.take(id, n)) break;
      grid[slot] = { id, n };
    }
    changed();
  }

  function paint(): void {
    box.replaceChildren();
    const left = document.createElement('div');
    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;margin-bottom:8px;color:#333';
    title.textContent = mode === 'table' ? 'Werkbank' : 'Inventar';
    left.append(title);

    // Herstell-Bereich
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:center;gap:14px;margin-bottom:12px';
    const gridSize = mode === 'table' ? 3 : 2;
    const craftGrid = document.createElement('div');
    craftGrid.style.cssText = `display:grid;grid-template-columns:repeat(${gridSize},${SLOT}px);gap:2px`;
    for (let j = 0; j < gridSize * gridSize; j++) {
      craftGrid.append(
        makeSlot(grid[j] ?? null, (btn) => {
          const r = clickStack(grid[j] ?? null, cursor, btn);
          grid[j] = r.slot;
          cursor = r.cursor;
          changed();
        }),
      );
    }
    const arrow = document.createElement('div');
    arrow.textContent = '➜';
    arrow.style.cssText = 'font-size:22px;color:#555';
    const recipe = findRecipe(grid, ctx());
    const out = makeSlot(
      recipe ? { id: recipe.output[0], n: recipe.output[1] } : null,
      () => {
        if (!recipe) return;
        const r = takeResult(grid, recipe, cursor);
        if (!r.crafted) return;
        cursor = r.cursor;
        deps.onCraft();
        changed();
      },
      CELL + 4,
    );
    top.append(craftGrid, arrow, out);
    left.append(top);

    // Hauptinventar (Slots 9–35) und Hotbar (0–8)
    const main = document.createElement('div');
    main.style.cssText = `display:grid;grid-template-columns:repeat(9,${SLOT}px);gap:2px`;
    for (let i = HOTBAR_SIZE; i < INV_SLOTS; i++) main.append(invSlot(i));
    left.append(main);
    const hot = document.createElement('div');
    hot.style.cssText = `display:grid;grid-template-columns:repeat(9,${SLOT}px);gap:2px;margin-top:10px`;
    for (let i = 0; i < HOTBAR_SIZE; i++) hot.append(invSlot(i));
    left.append(hot);

    const help = document.createElement('div');
    help.style.cssText = 'margin-top:8px;color:#555;font-size:12px';
    help.textContent = 'Links: aufnehmen/ablegen · Rechts: halbieren · I, E oder Esc schließt';
    left.append(help);
    box.append(left);

    box.append(recipeBook());
    paintCursor();
  }

  /** Rezeptbuch rechts: Kacheln, auf die man klickt, um das Raster zu füllen. */
  function recipeBook(): HTMLElement {
    const book = document.createElement('div');
    book.style.cssText = 'width:200px;display:flex;flex-direction:column;gap:6px;max-height:420px;overflow:auto';
    const head = document.createElement('div');
    head.style.cssText = 'font-weight:700;color:#333';
    head.textContent = 'Rezeptbuch';
    book.append(head);
    for (const r of RECIPES) {
      const ok = recipeAvailable(r);
      const have = hasIngredients(r);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.disabled = !ok;
      tile.title = !ok
        ? 'Nur an der Werkbank bzw. mit Blaupause'
        : have
          ? 'Klicken: Zutaten ins Raster legen'
          : 'Zutaten fehlen';
      tile.style.cssText =
        'display:flex;align-items:center;gap:8px;padding:4px;text-align:left;cursor:pointer;' +
        `background:#e0e0e0;border:2px solid #555;border-radius:3px;opacity:${ok && have ? 1 : 0.45}`;
      const icon = document.createElement('span');
      icon.style.cssText =
        `width:28px;height:28px;flex:none;border:2px solid #222;background:${hue(r.output[0])};` +
        'color:#fff;font-size:9px;display:flex;align-items:center;justify-content:center;text-shadow:1px 1px #000';
      icon.textContent = `${r.output[1]}`;
      const label = document.createElement('span');
      label.style.fontSize = '12px';
      label.textContent = r.name;
      tile.append(icon, label);
      tile.addEventListener('click', () => fillFromRecipe(r));
      book.append(tile);
    }
    return book;
  }

  function invSlot(i: number): HTMLElement {
    return makeSlot(inv.slots[i], (btn) => {
      const r = clickStack(inv.slots[i], cursor, btn);
      inv.slots[i] = r.slot;
      cursor = r.cursor;
      changed();
    });
  }

  function paintCursor(): void {
    if (!cursor) {
      cursorEl.style.display = 'none';
      return;
    }
    cursorEl.style.display = 'flex';
    cursorEl.replaceChildren();
    cursorEl.style.background = hue(cursor.id);
    const label = document.createElement('span');
    label.textContent = slotName(cursor.id);
    label.style.whiteSpace = 'pre-line';
    cursorEl.append(label);
    if (cursor.n > 1) {
      const n = document.createElement('span');
      n.textContent = String(cursor.n);
      n.style.cssText = 'position:absolute;right:3px;bottom:1px;font-weight:700;font-size:12px';
      cursorEl.append(n);
    }
  }

  el.addEventListener('mousemove', (e) => {
    cursorEl.style.left = `${e.clientX}px`;
    cursorEl.style.top = `${e.clientY}px`;
  });

  function show(m: 'inv' | 'table'): void {
    mode = m;
    open = true;
    el.style.display = 'flex';
    const size = m === 'table' ? 9 : 4;
    if (grid.length !== size) grid = Array.from({ length: size }, () => null);
    paint();
  }

  function close(): void {
    if (!open) return;
    // Stapel auf dem Mauszeiger und Raster-Inhalte zurück ins Inventar.
    if (cursor) inv.add(cursor.id, cursor.n);
    for (const s of grid) if (s) inv.add(s.id, s.n);
    cursor = null;
    grid = [];
    open = false;
    el.style.display = 'none';
    paintCursor();
    deps.onChange();
  }

  return {
    openInventory: () => show('inv'),
    openTable: () => show('table'),
    close,
    isOpen: () => open,
  };
}
