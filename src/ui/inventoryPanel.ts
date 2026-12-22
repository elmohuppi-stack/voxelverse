import { Inventory, INV_SLOTS, HOTBAR_SIZE, ITEM_NAMES, RECIPES, type Stack } from '../game/inventory';
import { ITEM_BLUEPRINT } from '../game/story';
import { clickStack, findRecipe, takeResult, type Grid } from '../game/crafting';

/**
 * Minecraft-Stil: Inventar (2×2 Herstellen) mit Taste I und Werkbank (3×3) per Rechtsklick
 * auf eine Werkbank. Stapel werden mit Maus aufgenommen, abgelegt und geteilt.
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
    'padding:14px;position:relative;user-select:none;width:max-content;max-width:94vw;box-sizing:border-box';
  el.append(box);
  root.append(el);

  const cursorEl = document.createElement('div');
  cursorEl.style.cssText =
    'position:fixed;pointer-events:none;z-index:31;display:none;width:' + (CELL - 8) + 'px;height:' +
    (CELL - 8) + 'px;transform:translate(-50%,-50%)';
  root.append(cursorEl);

  let open = false;
  let mode: 'inv' | 'table' = 'inv';
  let grid: Grid = [];
  let cursor: Stack | null = null;

  const ctx = () => ({ workbench: mode === 'table', blueprint: inv.count(ITEM_BLUEPRINT) > 0 });

  const stackLabel = (s: Stack | null): string => (s ? `${ITEM_NAMES[s.id] ?? '?'}` : '');

  function makeSlot(s: Stack | null, onClick: (btn: 'left' | 'right') => void, big = false): HTMLElement {
    const d = document.createElement('div');
    const size = big ? CELL : CELL - 4;
    d.style.cssText =
      `width:${size}px;height:${size}px;box-sizing:border-box;position:relative;cursor:pointer;` +
      'background:#8b8b8b;border:2px solid;border-color:#373737 #fff #fff #373737;' +
      'display:flex;align-items:center;justify-content:center;font-size:10px;text-align:center;' +
      'line-height:1.05;overflow:hidden;color:#fff;text-shadow:1px 1px #000';
    if (s) {
      d.style.background = `hsl(${(s.id * 67) % 360} 40% 42%)`;
      const label = document.createElement('span');
      label.textContent = stackLabel(s);
      label.style.padding = '2px';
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

  function paint(): void {
    box.replaceChildren();
    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;margin-bottom:8px;color:#333';
    title.textContent = mode === 'table' ? 'Werkbank' : 'Inventar';
    box.append(title);

    // Herstell-Bereich
    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:center;gap:14px;margin-bottom:12px';
    const gridSize = mode === 'table' ? 3 : 2;
    const craftGrid = document.createElement('div');
    craftGrid.style.cssText = `display:grid;grid-template-columns:repeat(${gridSize},${CELL - 4}px);gap:2px`;
    for (let j = 0; j < gridSize * gridSize; j++) {
      craftGrid.append(
        makeSlot(
          grid[j] ?? null,
          (btn) => {
            const r = clickStack(grid[j] ?? null, cursor, btn);
            grid[j] = r.slot;
            cursor = r.cursor;
            changed();
          },
        ),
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
      true,
    );
    top.append(craftGrid, arrow, out);
    box.append(top);

    // Hauptinventar (Slots 9–35) und Hotbar (0–8)
    const main = document.createElement('div');
    main.style.cssText = 'display:grid;grid-template-columns:repeat(9,' + (CELL - 4) + 'px);gap:2px';
    for (let i = HOTBAR_SIZE; i < INV_SLOTS; i++) main.append(invSlot(i));
    box.append(main);
    const hot = document.createElement('div');
    hot.style.cssText = 'display:grid;grid-template-columns:repeat(9,' + (CELL - 4) + 'px);gap:2px;margin-top:10px';
    for (let i = 0; i < HOTBAR_SIZE; i++) hot.append(invSlot(i));
    box.append(hot);

    // Rezeptliste
    const recipes = document.createElement('div');
    recipes.style.cssText = 'margin-top:12px;font-size:12px;color:#333;max-width:420px;line-height:1.6';
    const rt = document.createElement('div');
    rt.style.fontWeight = '700';
    rt.textContent = 'Rezepte';
    recipes.append(rt);
    for (const r of RECIPES) {
      const line = document.createElement('div');
      line.textContent = `• ${r.name}`;
      recipes.append(line);
    }
    const help = document.createElement('div');
    help.style.cssText = 'margin-top:6px;color:#555';
    help.textContent = 'Links: aufnehmen/ablegen · Rechts: halbieren · I, E oder Esc schließt';
    recipes.append(help);
    box.append(recipes);
    paintCursor();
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
    cursorEl.style.background = `hsl(${(cursor.id * 67) % 360} 40% 42%)`;
    cursorEl.style.border = '2px solid #000';
    cursorEl.style.color = '#fff';
    cursorEl.style.fontSize = '10px';
    cursorEl.textContent = `${stackLabel(cursor)} ${cursor.n > 1 ? cursor.n : ''}`.trim();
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

