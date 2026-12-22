import { describe, expect, it } from 'vitest';
import { AIR, BEDROCK, GRASS, ORE, STONE, WORKBENCH } from '../voxel/world';
import { Inventory, ITEM_INGOT, RECIPES } from './inventory';

describe('Inventar', () => {
  it('zählt Blöcke und nimmt sie wieder weg', () => {
    const inv = new Inventory();
    inv.add(STONE, 3);
    expect(inv.count(STONE)).toBe(3);
    expect(inv.take(STONE, 2)).toBe(true);
    expect(inv.count(STONE)).toBe(1);
    expect(inv.take(STONE, 5)).toBe(false);
    expect(inv.count(STONE)).toBe(1);
  });

  it('nimmt Luft und Bedrock nicht auf', () => {
    const inv = new Inventory();
    inv.add(AIR);
    inv.add(BEDROCK);
    expect(inv.toJSON()).toEqual([]);
  });

  it('Hotbar: Auswahl über Slots, Ungültiges wird ignoriert', () => {
    const inv = new Inventory();
    expect(inv.selectedBlock).toBe(STONE);
    inv.select(2);
    expect(inv.selectedBlock).toBe(ORE);
    inv.select(20);
    expect(inv.selected).toBe(2);
  });

  it('Rezept Barren: 2 Erz → 1 Barren, nur mit genug Zutaten', () => {
    const inv = new Inventory();
    const barren = RECIPES.find((r) => r.id === 'barren')!;
    inv.add(ORE, 1);
    expect(inv.craft(barren)).toBe(false);
    expect(inv.count(ORE)).toBe(1);
    inv.add(ORE, 1);
    expect(inv.craft(barren)).toBe(true);
    expect(inv.count(ORE)).toBe(0);
    expect(inv.count(ITEM_INGOT)).toBe(1);
  });

  it('speichert und lädt die Zählungen (kaputte Einträge werden übergangen)', () => {
    const inv = new Inventory();
    inv.add(GRASS, 4);
    inv.add(WORKBENCH, 1);
    const copy = new Inventory();
    copy.fromJSON(JSON.parse(JSON.stringify(inv.toJSON())));
    expect(copy.count(GRASS)).toBe(4);
    expect(copy.count(WORKBENCH)).toBe(1);
    copy.fromJSON([[STONE, 'x'], 'kaputt', [ORE, 2]]);
    expect(copy.count(STONE)).toBe(0);
    expect(copy.count(ORE)).toBe(2);
  });
});
