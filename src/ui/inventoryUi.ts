import { Inventory, ITEM_NAMES, RECIPES, HOTBAR_SIZE } from '../game/inventory';
import type { ScanResult } from '../game/scanner';

/**
 * Hotbar, Rezeptfenster und Scan-Meldung. Alles als DOM-Text (kein innerHTML),
 * damit keine Zahl oder Name aus der Welt als Markup interpretiert wird.
 */
export interface InventoryUi {
  render(inv: Inventory, craftOpen: boolean, nearBench: boolean): void;
  showScan(result: ScanResult, radius: number): void;
  tick(nowMs: number): void;
}

export function createInventoryUi(root: HTMLElement): InventoryUi {
  const hotbar = document.createElement('div');
  hotbar.className = 'hotbar';
  const craft = document.createElement('div');
  craft.className = 'craft';
  craft.hidden = true;
  const scan = document.createElement('div');
  scan.className = 'scan';
  scan.hidden = true;
  root.append(craft, hotbar, scan);

  let scanUntil = 0;

  return {
    render(inv, craftOpen, nearBench) {
      hotbar.replaceChildren();
      for (let s = 0; s < HOTBAR_SIZE; s++) {
        const id = inv.hotbar[s];
        const slot = document.createElement('div');
        slot.className = 'slot' + (s === inv.selected ? ' sel' : '');
        const key = document.createElement('span');
        key.className = 'key';
        key.textContent = String(s + 1);
        const name = document.createElement('span');
        name.className = 'name';
        const n = id === 0 ? 0 : inv.count(id);
        name.textContent = id === 0 ? '' : `${ITEM_NAMES[id] ?? '?'} ${n}`;
        slot.append(key, name);
        hotbar.append(slot);
      }

      craft.hidden = !craftOpen;
      if (craftOpen) {
        const head = document.createElement('div');
        head.className = 'craft-head';
        head.textContent = nearBench
          ? 'Rezepte (Zahl = herstellen, C = schließen)'
          : 'Rezepte: Werkbank in der Nähe nötig (C = schließen)';
        craft.replaceChildren(head);
        RECIPES.forEach((r, idx) => {
          const row = document.createElement('div');
          const ok = nearBench && r.inputs.every(([id, n]) => inv.count(id) >= n);
          row.className = 'recipe' + (ok ? ' ok' : '');
          row.textContent = `${idx + 1}  ${r.name}`;
          craft.append(row);
        });
      }
    },

    showScan(result, radius) {
      scan.hidden = false;
      if (result.count === 0) {
        scan.textContent = `Scan (${radius} m): kein Erz`;
      } else {
        const rel =
          result.nearestDk === 0
            ? 'auf deiner Höhe'
            : result.nearestDk < 0
              ? `${-result.nearestDk} m tiefer`
              : `${result.nearestDk} m höher`;
        scan.textContent = `Scan (${radius} m): ${result.count} Erzblöcke · nächstes ${result.nearest.toFixed(1)} m, ${rel}`;
      }
      scanUntil = performance.now() + 5000;
    },

    tick(nowMs) {
      if (!scan.hidden && nowMs > scanUntil) scan.hidden = true;
    },
  };
}

