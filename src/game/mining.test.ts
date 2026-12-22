import { describe, expect, it } from 'vitest';
import { AIR, BEDROCK, GRASS, ORE, STONE, WORKBENCH } from '../voxel/world';
import { ITEM_PICKAXE, ITEM_SHOVEL } from './inventory';
import { breakTime, MiningState, toolSpeed } from './mining';

describe('Abbauzeit', () => {
  it('Spitzhacke ist auf Stein viermal schneller als mit der Hand', () => {
    const hand = breakTime(STONE, AIR);
    const pick = breakTime(STONE, ITEM_PICKAXE);
    expect(hand / pick).toBeCloseTo(4, 6);
  });

  it('Schaufel gilt für Gras, Spitzhacke nicht', () => {
    expect(toolSpeed(ITEM_SHOVEL, GRASS)).toBe(4);
    expect(toolSpeed(ITEM_PICKAXE, GRASS)).toBe(1);
    expect(toolSpeed(ITEM_PICKAXE, WORKBENCH)).toBe(4);
  });

  it('Erz dauert mit der Hand länger als Gras', () => {
    expect(breakTime(ORE, AIR)).toBeGreaterThan(breakTime(GRASS, AIR));
  });

  it('Bedrock ist unzerstörbar', () => {
    expect(breakTime(BEDROCK, ITEM_PICKAXE)).toBe(Infinity);
  });
});

describe('MiningState', () => {
  it('fertig nach der Dauer, Zielwechsel startet neu', () => {
    const m = new MiningState();
    expect(m.update(0.5, 'a', 1)).toBe(false);
    expect(m.update(0.5, 'a', 1)).toBe(true);
    expect(m.update(0.5, 'b', 1)).toBe(false);
    expect(m.fraction(1)).toBeCloseTo(0.5, 6);
  });

  it('Loslassen setzt den Fortschritt zurück', () => {
    const m = new MiningState();
    m.update(0.5, 'a', 1);
    m.update(0.1, null, 1);
    expect(m.fraction(1)).toBe(0);
    expect(m.update(0.5, 'a', 1)).toBe(false);
  });
});
