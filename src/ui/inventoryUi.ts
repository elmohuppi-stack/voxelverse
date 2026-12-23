import { Inventory, ITEM_NAMES, HOTBAR_SIZE } from '../game/inventory';
import { bearingLabel, type ScanResult } from '../game/scanner';

/**
 * Hotbar, Rezeptfenster und Scan-Meldung. Alles als DOM-Text (kein innerHTML),
 * damit keine Zahl oder Name aus der Welt als Markup interpretiert wird.
 */
export interface InventoryUi {
  render(inv: Inventory): void;
  /** Nur die Hotbar; die Scan-Meldung bleibt sichtbar. */
  setHotbarVisible(visible: boolean): void;
  showScan(result: ScanResult, radius: number): void;
  /** Live-Richtung zum nächsten Erz, solange die Scan-Meldung sichtbar ist. */
  pointScan(bearingRad: number, horizontalM: number, verticalM: number): void;
  scanVisible(): boolean;
  hideScan(): void;
  tick(nowMs: number): void;
}

export function createInventoryUi(root: HTMLElement): InventoryUi {
  const hotbar = document.createElement('div');
  hotbar.className = 'hotbar';
  const scan = document.createElement('div');
  scan.className = 'scan';
  scan.hidden = true;
  const scanText = document.createElement('span');
  const arrow = document.createElement('span');
  arrow.className = 'arrow';
  arrow.textContent = '↑';
  scan.append(arrow, scanText);
  root.append(scan, hotbar);

  let scanUntil = 0;

  return {
    setHotbarVisible(visible) {
      // `hidden` würde vom `display: flex` im Stylesheet überstimmt.
      hotbar.style.display = visible ? '' : 'none';
    },

    render(inv) {
      hotbar.replaceChildren();
      for (let s = 0; s < HOTBAR_SIZE; s++) {
        const stack = inv.slots[s];
        const slot = document.createElement('div');
        slot.className = 'slot' + (s === inv.selected ? ' sel' : '');
        const key = document.createElement('span');
        key.className = 'key';
        key.textContent = String(s + 1);
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = stack ? `${ITEM_NAMES[stack.id] ?? '?'} ${stack.n}` : '';
        slot.append(key, name);
        hotbar.append(slot);
      }
    },

    showScan(result, radius) {
      scan.hidden = false;
      const found = result.count > 0;
      arrow.hidden = !found;
      // Bei Fund füllt pointScan den Text, damit nur eine Angabe dasteht.
      if (!found) scanText.textContent = `Scan (${radius} m): kein Erz`;
      scanUntil = performance.now() + 10000;
    },

    pointScan(bearingRad, horizontalM, verticalM) {
      const below = horizontalM < 1;
      const height =
        verticalM === 0
          ? 'auf deiner Höhe'
          : verticalM < 0
            ? `${-verticalM} m tiefer`
            : `${verticalM} m höher`;
      // Direkt über/unter dem Spieler zeigt der Pfeil die Höhe statt der Richtung.
      const glyph = below && verticalM < 0 ? '↓' : '↑';
      const transform = below ? 'none' : `rotate(${bearingRad.toFixed(2)}rad)`;
      const text = below
        ? `Nächstes Erz: direkt bei dir, ${height}`
        : `Nächstes Erz: ${bearingLabel(bearingRad)}, ${Math.round(horizontalM)} m, ${height}`;
      // Läuft jedes Bild: DOM nur anfassen, wenn sich etwas ändert.
      if (arrow.textContent !== glyph) arrow.textContent = glyph;
      if (arrow.style.transform !== transform) arrow.style.transform = transform;
      if (scanText.textContent !== text) scanText.textContent = text;
    },

    scanVisible: () => !scan.hidden,

    hideScan() {
      scan.hidden = true;
    },

    tick(nowMs) {
      if (!scan.hidden && nowMs > scanUntil) scan.hidden = true;
    },
  };
}
