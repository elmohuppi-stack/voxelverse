import { describe, expect, it } from 'vitest';
import { FloatingOrigin, REBASE_THRESHOLD_M } from './floatingOrigin';
import { length, sub, type Vec3 } from './coordinates';

describe('FloatingOrigin (S4)', () => {
  it('rebased erst oberhalb der Schwelle und setzt den Origin auf die Kamera', () => {
    const frame = new FloatingOrigin(10_000);
    expect(frame.update({ x: 0, y: 1050, z: 0 })).toBe(false); // Oberfläche
    expect(frame.rebases).toBe(0);
    expect(frame.update({ x: 0, y: 11_050, z: 0 })).toBe(true); // Orbit
    expect(frame.rebases).toBe(1);
    expect(frame.origin).toEqual({ x: 0, y: 11_050, z: 0 });
    expect(frame.update({ x: 0, y: 11_050, z: 0 })).toBe(false); // danach kamera-nah
  });

  it('Spec-Schwelle ist 10 km (Richtwert, per Parameter messbar)', () => {
    expect(REBASE_THRESHOLD_M).toBe(10_000);
    const frame = new FloatingOrigin();
    expect(frame.update({ x: 10_000, y: 0, z: 0 })).toBe(false); // genau auf der Schwelle
    expect(frame.update({ x: 10_001, y: 0, z: 0 })).toBe(true);
  });

  it('toRender liefert kleine kamera-relative Koordinaten nach dem Rebase', () => {
    const frame = new FloatingOrigin(10_000);
    const camera: Vec3 = { x: 300, y: 31_000, z: -200 };
    frame.update(camera);
    const r = frame.toRender(camera);
    expect(length(r)).toBe(0);
    const surface = frame.toRender({ x: 300, y: 1050, z: -200 });
    expect(length(surface)).toBeLessThan(31_000);
    expect(frame.distanceTo(camera)).toBe(0);
  });

  it('Rebase ändert die kamera-relative Geometrie nicht (kein Sprung/Jitter)', () => {
    const frame = new FloatingOrigin(10_000);
    const camera: Vec3 = { x: 120, y: 31_000, z: 80 };
    const punkt: Vec3 = { x: 900, y: 600, z: -100 };
    const relativVorher = sub(punkt, camera);
    frame.update(camera); // Rebase im Orbit
    const relativNachher = sub(frame.toRender(punkt), frame.toRender(camera));
    expect(relativNachher.x).toBeCloseTo(relativVorher.x, 9);
    expect(relativNachher.y).toBeCloseTo(relativVorher.y, 9);
    expect(relativNachher.z).toBeCloseTo(relativVorher.z, 9);
  });

  it('mehrere Rebases akkumulieren keinen Fehler (Origin bleibt exakt)', () => {
    const frame = new FloatingOrigin(1000);
    // Aufstieg in 1.5-km-Schritten bis 30 km, dann Abstieg – jeder Schritt rebased.
    for (let y = 2500; y <= 31_000; y += 1500) {
      expect(frame.update({ x: 0, y, z: 0 })).toBe(true);
      expect(frame.toRender({ x: 0, y, z: 0 })).toEqual({ x: 0, y: 0, z: 0 });
    }
    expect(frame.rebases).toBeGreaterThan(1);
    for (let y = 29_500; y >= 1000; y -= 1500) {
      expect(frame.update({ x: 0, y, z: 0 })).toBe(true);
      expect(frame.toRender({ x: 0, y, z: 0 })).toEqual({ x: 0, y: 0, z: 0 });
    }
  });

  it('Weltkoordinaten müssen float64 sein: float32 driftet bei 30 km', () => {
    // 300k Schritte à 0.1 m (0.1 ist binär nicht exakt) Richtung Orbit.
    let y64 = 0;
    let y32 = 0;
    for (let i = 0; i < 300_000; i++) {
      y64 += 0.1;
      y32 = Math.fround(y32 + 0.1);
    }
    expect(Math.abs(y64 - 30_000)).toBeLessThan(1e-6);
    expect(Math.abs(y32 - 30_000)).toBeGreaterThan(0.001); // mm-Drift → GPU-Jitter
  });
});
