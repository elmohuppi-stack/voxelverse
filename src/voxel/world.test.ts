import { describe, expect, it } from 'vitest';
import { createTerrain } from '../world/terrain';
import { buildChunkGeometry } from './mesher';
import { AIR, GRASS, STONE, VoxelWorld } from './world';

function makeWorld(): VoxelWorld {
  return new VoxelWorld(1000, createTerrain(5));
}

describe('VoxelWorld', () => {
  it('natürliche Säule: Gras oben, Stein darunter, Luft darüber', () => {
    const w = makeWorld();
    const s = w.surfaceK(2, 1000, 1000);
    expect(w.getBlock(2, 1000, 1000, s)).toBe(GRASS);
    expect(w.getBlock(2, 1000, 1000, s - 1)).toBe(STONE);
    expect(w.getBlock(2, 1000, 1000, s + 1)).toBe(AIR);
  });

  it('Mining entfernt den Oberflächenblock und topK folgt', () => {
    const w = makeWorld();
    const s = w.surfaceK(2, 1000, 1000);
    w.setBlock(2, 1000, 1000, s, AIR);
    expect(w.getBlock(2, 1000, 1000, s)).toBe(AIR);
    expect(w.topK(2, 1000, 1000)).toBe(s - 1);
  });

  it('Building über der Oberfläche wird Teil der Säule', () => {
    const w = makeWorld();
    const s = w.surfaceK(2, 1000, 1000);
    w.setBlock(2, 1000, 1000, s + 3, STONE);
    expect(w.topK(2, 1000, 1000)).toBe(s + 3);
  });

  it('Save-Roundtrip: gleicher Seed + Version stellt Edits wieder her', () => {
    const w = makeWorld();
    w.setBlock(2, 1000, 1000, 40, STONE);
    w.setBlock(0, 5, 5, 10, AIR);
    const json = w.serialize();
    const w2 = makeWorld();
    expect(w2.loadEdits(json)).toBe(true);
    expect(w2.getBlock(2, 1000, 1000, 40)).toBe(STONE);
    expect(w2.getBlock(0, 5, 5, 10)).toBe(AIR);
    expect(w2.edits.size).toBe(2);
  });

  it('lehnt Saves mit fremdem Seed oder falscher worldgenVersion ab', () => {
    const w = makeWorld();
    const data = JSON.parse(w.serialize());
    data.seed = 999;
    expect(w.loadEdits(JSON.stringify(data))).toBe(false);
    data.seed = 5;
    data.worldgenVersion = 99;
    expect(w.loadEdits(JSON.stringify(data))).toBe(false);
  });

  it('mesht einen isolierten Block mit 6 Quad-Seiten', () => {
    const w = makeWorld();
    const s = w.surfaceK(2, 1000, 1000);
    w.setBlock(2, 1000, 1000, s + 40, STONE);
    const c = w.chunkOf(2, 1000, 1000, s + 40);
    const geo = buildChunkGeometry(w, w.grid, c.face, c.cx, c.cy, c.cz);
    expect(geo).not.toBeNull();
    expect(geo!.getAttribute('position').count).toBe(36);
  });
});
