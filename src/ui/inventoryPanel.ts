import { Inventory, ITEM_NAMES, PLACEABLE, RECIPES } from '../game/inventory';
import { ITEM_BLUEPRINT } from '../game/story';

/**
 * Inventar-Overlay (Taste I): alle Bestände, Rezepte mit Klick zum Herstellen und
 * Klick auf einen platzierbaren Block legt ihn in den gewählten Hotbar-Slot.
 * Der Mauszeiger ist frei, solange das Overlay offen ist (main.ts gibt Pointer-Lock ab).
 */
export interface InventoryPanelCallbacks {
  onCraft(recipeIndex: number): void;
  onAssign(blockId: number): void;
  onClose(): void;
}

export interface InventoryPanel {
  open(inv: Inventory, nearBench: boolean): void;
  close(): void;
  isOpen(): boolean;
  /** Neu zeichnen, z. B. nach Herstellen oder Hotbar-Änderung. */
  refresh(inv: Inventory, nearBench: boolean): void;
}

export function createInventoryPanel(root: HTMLElement, cb: InventoryPanelCallbacks): InventoryPanel {
  const el = document.createElement('div');
  el.id = 'inventory-panel';
  el.hidden = true;
  el.style.cssText =
    'position:fixed;inset:0;background:rgba(5,8,12,0.72);display:flex;align-items:center;' +
    'justify-content:center;z-index:30;font:14px/1.45 system-ui,sans-serif;color:#e6ecf2';
  root.appendChild(el);

  let open = false;
  let inv: Inventory | null = null;
  let nearBench = false;

  const paint = (): void => {
    if (!inv) return;
    el.replaceChildren();
    const box = document.createElement('div');
    box.style.cssText =
      'background:#141a22;border:1px solid #3a4658;border-radius:8px;padding:16px;' +
      'min-width:min(520px,92vw);max-height:86vh;overflow:auto';

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';
    const title = document.createElement('strong');
    title.textContent = 'Inventar (I schließt)';
    const close = document.createElement('button');
    close.textContent = 'Schließen';
    close.onclick = () => cb.onClose();
    head.append(title, close);
    box.append(head);

    const itemsTitle = document.createElement('div');
    itemsTitle.textContent = 'Bestand – Blöcke anklicken, um sie in den gewählten Slot zu legen';
    itemsTitle.style.margin = '6px 0';
    box.append(itemsTitle);
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px';
    const entries = inv.entries();
    if (entries.length === 0) {
      const none = document.createElement('div');
      none.textContent = 'Noch leer – baue Blöcke ab.';
      grid.append(none);
    }
    for (const [id, n] of entries) {
      const cell = document.createElement('button');
      const placeable = (PLACEABLE as readonly number[]).includes(id);
      cell.textContent = `${ITEM_NAMES[id] ?? '?'} × ${n}`;
      cell.disabled = !placeable;
      cell.title = placeable ? 'In den gewählten Hotbar-Slot legen' : 'Nur zum Herstellen';
      cell.onclick = () => cb.onAssign(id);
      grid.append(cell);
    }
    box.append(grid);

    const recTitle = document.createElement('div');
    recTitle.style.margin = '14px 0 6px';
    recTitle.textContent = nearBench
      ? 'Rezepte – anklicken zum Herstellen'
      : 'Rezepte – Werkbank in der Nähe für Barren nötig';
    box.append(recTitle);
    RECIPES.forEach((r, idx) => {
      const row = document.createElement('button');
      const allIn = r.inputs.every(([id, n]) => inv!.count(id) >= n);
      const reachable = !r.needsWorkbench || nearBench;
      const bpOk = !r.requiresBlueprint || inv!.count(ITEM_BLUEPRINT) >= 1;
      row.disabled = !(allIn && reachable && bpOk);
      row.textContent = `${r.name}`;
      row.style.cssText = 'display:block;width:100%;text-align:left;margin:3px 0';
      row.onclick = () => cb.onCraft(idx);
      box.append(row);
    });

    el.append(box);
  };

  return {
    open(i, bench) {
      inv = i;
      nearBench = bench;
      open = true;
      el.hidden = false;
      paint();
    },
    close() {
      open = false;
      el.hidden = true;
      inv = null;
    },
    isOpen: () => open,
    refresh(i, bench) {
      inv = i;
      nearBench = bench;
      paint();
    },
  };
}
