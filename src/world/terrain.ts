import { createNoise3D } from 'simplex-noise';
import { mulberry32 } from '../core/rng';
import type { Vec3 } from '../core/coordinates';

export interface Terrain {
  readonly seed: number;
  /** Testplanet: konstante Höhe (glatte Kugel) statt Noise. */
  readonly flat: boolean;
  /** Höhe über der Referenzkugel in Metern. Deterministisch für (seed, dir). */
  heightAt(dir: Vec3): number;
}

/**
 * Terrain-Sampling auf dem Einheits-Richtungsvektor (Entscheidung E4):
 * eine Funktion für alle Darstellungsstufen, keine Nähte an Würfelflächen-Kanten.
 * flat=true liefert konstante Höhe 0 → vollkommen glatter Testplanet, auf dem
 * Naht-/Crack-Fehler an den Würfelkanten nicht im Noise versteckt sind.
 */
export function createTerrain(seed: number, flat = false): Terrain {
  if (flat) return { seed, flat, heightAt: () => 0 };
  const noise = createNoise3D(mulberry32(seed));

  const fbm = (x: number, y: number, z: number, octaves: number): number => {
    let sum = 0;
    let amp = 1;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise(x * freq, y * freq, z * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  };

  return {
    seed,
    flat: false,
    heightAt(dir: Vec3): number {
      const continents = fbm(dir.x * 1.8, dir.y * 1.8, dir.z * 1.8, 4);
      const hills = fbm(dir.x * 6, dir.y * 6, dir.z * 6, 3);
      const detail = noise(dir.x * 24, dir.y * 24, dir.z * 24);
      return 40 * continents + 12 * hills + 2 * detail;
    },
  };
}

export function groundRadius(dir: Vec3, terrain: Terrain, planetRadius: number): number {
  return planetRadius + terrain.heightAt(dir);
}
