import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STORY_LOGS, StoryProgress, storyLayout } from './story';

const R = 1000;
const spawn = new THREE.Vector3(0.3, 1, 0.2).normalize();
const chord = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().sub(b).length() * R;

describe('storyLayout', () => {
  it('ist deterministisch pro Seed', () => {
    const a = storyLayout(1337, spawn, R);
    const b = storyLayout(1337, spawn, R);
    expect(a.wreck.distanceTo(b.wreck)).toBe(0);
    expect(a.logs[1].distanceTo(b.logs[1])).toBe(0);
  });

  it('liegt in Reichweite des Spawns und die Logs nahe am Wrack', () => {
    for (const seed of [1, 42, 1337, 99999]) {
      const l = storyLayout(seed, spawn, R);
      const d = chord(l.wreck, spawn);
      expect(d).toBeGreaterThanOrEqual(55);
      expect(d).toBeLessThanOrEqual(125);
      expect(l.logs).toHaveLength(STORY_LOGS.length);
      for (const log of l.logs) expect(chord(log, l.wreck)).toBeLessThanOrEqual(10);
    }
  });
});

describe('StoryProgress', () => {
  it('zählt Logs nur einmal und merkt die Blaupause', () => {
    const p = new StoryProgress();
    expect(p.readLog(0)).toBe(true);
    expect(p.readLog(0)).toBe(false);
    expect(p.complete).toBe(false);
    for (const l of STORY_LOGS) p.readLog(l.id);
    p.blueprintTaken = true;
    expect(p.complete).toBe(true);
  });

  it('Speichern und Laden, kaputte Einträge werden verworfen', () => {
    const p = new StoryProgress();
    p.readLog(1);
    p.blueprintTaken = true;
    const q = new StoryProgress();
    q.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
    expect([...q.logsRead]).toEqual([1]);
    expect(q.blueprintTaken).toBe(true);
    const r = new StoryProgress();
    r.fromJSON({ logs: [1, 'x', 77], blueprint: 'ja' });
    expect([...r.logsRead]).toEqual([1]);
    expect(r.blueprintTaken).toBe(false);
  });
});
