import { describe, expect, it } from 'vitest';
import { AIR, BEDROCK, GRASS, ORE, STONE } from '../voxel/world';
import { Inventory } from './inventory';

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
    inv.add(STONE, 1);
    inv.add(ORE, 1);
    expect(inv.selectedBlock).toBe(STONE);
    inv.select(1);
    expect(inv.selectedBlock).toBe(ORE);
    inv.select(20);
    expect(inv.selected).toBe(1);
    expect(inv.hotbarIds.slice(0, 3)).toEqual([STONE, ORE, AIR]);
  });

  it('entries() fasst Stapel zusammen', () => {
    const inv = new Inventory();
    inv.add(ORE, 2);
    inv.add(STONE, 5);
    inv.take(ORE, 2);
    expect(inv.entries()).toEqual([[STONE, 5]]);
  });

  it('speichert und lädt, kaputte Einträge werden übergangen', () => {
    const inv = new Inventory();
    inv.add(GRASS, 4);
    const copy = new Inventory();
    copy.fromJSON(JSON.parse(JSON.stringify(inv.toJSON())));
    expect(copy.count(GRASS)).toBe(4);
    copy.fromJSON([[STONE, 'x'], 'kaputt', [ORE, 2]]);
    expect(copy.count(STONE)).toBe(0);
    expect(copy.count(ORE)).toBe(2);
  });
});
