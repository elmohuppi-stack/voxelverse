import { describe, expect, it } from 'vitest';
import { bandMargin, selectsCenter } from './bandSelect';

/** Einfacher, deterministischer Zufall (LCG) für reproduzierbare Stichproben. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Lückenlos und ohne Doppelung: Für jeden Punkt im Abstand d vom Spieler wählt der
 * Chunk, der d enthält, das richtige Band. Innen: Punkt < P → Fein-Band, Punkt ≥ P →
 * Ring-Band. Der Chunk-Mittelpunkt liegt höchstens eine halbe Diagonale vom Punkt.
 */
describe('Band-Auswahl an einer Grenze P', () => {
  const P = 232;
  const RING_OUTER = 320;

  it('jeder Punkt wird vom zuständigen Band erfasst', () => {
    const rand = rng(7);
    const fineSpan = 32;
    const ringSpan = 64;
    for (let n = 0; n < 4000; n++) {
      // Punkt im Abstand 150..330 m vom Spieler, zufällige Richtung (Ring nur bis 320 m geprüft).
      const r = 150 + rand() * 180;
      const a = rand() * Math.PI * 2;
      const px = r * Math.cos(a);
      const py = r * Math.sin(a);
      // Chunk, der den Punkt enthält, mit zufällig versetztem Gitter.
      const offF = rand() * fineSpan;
      const offR = rand() * ringSpan;
      const cFine = Math.hypot(
        (Math.floor((px - offF) / fineSpan) + 0.5) * fineSpan + offF,
        (Math.floor((py - offF) / fineSpan) + 0.5) * fineSpan + offF,
      );
      const cRing = Math.hypot(
        (Math.floor((px - offR) / ringSpan) + 0.5) * ringSpan + offR,
        (Math.floor((py - offR) / ringSpan) + 0.5) * ringSpan + offR,
      );
      if (r < P) {
        expect(selectsCenter(cFine, 0, P, fineSpan)).toBe(true);
      } else if (r < RING_OUTER) {
        expect(selectsCenter(cRing, P, RING_OUTER, ringSpan)).toBe(true);
      }
    }
  });

  it('Marge ist die halbe Diagonale', () => {
    expect(bandMargin(64)).toBeCloseTo(64 * Math.SQRT1_2, 9);
  });
});
