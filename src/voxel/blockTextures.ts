import * as THREE from 'three';
import { ATLAS_TILES, TILE_BEDROCK, TILE_DIRT, TILE_GRASS_SIDE, TILE_GRASS_TOP, TILE_ORE, TILE_WORKBENCH } from './meshData';

const TILE_PX = 16;

function hash(tile: number, x: number, y: number): number {
  let h = (tile * 374761393 + x * 668265263 + y * 1274126177) | 0;
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

type RGB = [number, number, number];
const GREENS: RGB[] = [
  [0.42, 0.62, 0.3],
  [0.36, 0.55, 0.26],
  [0.3, 0.47, 0.21],
  [0.48, 0.68, 0.34],
];
const BROWNS: RGB[] = [
  [0.45, 0.36, 0.26],
  [0.38, 0.3, 0.21],
  [0.52, 0.42, 0.3],
];
const GRAYS: RGB[] = [
  [0.52, 0.53, 0.55],
  [0.44, 0.45, 0.47],
  [0.6, 0.61, 0.63],
];

function pick(n: number, palette: RGB[]): RGB {
  return palette[Math.min(palette.length - 1, Math.floor(n * palette.length))];
}

/**
 * Prozeduraler Pixel-Atlas (Minecraft-Anmutung) mit echten Farben:
 * Gras grün/dunkelgrün, Erde braun, Stein grau, je Pixel Speckle.
 * Vertex-Colors liefern nur Helligkeits-Tint (Variation + Face-Shading).
 * Nearest-Filter für crisp Pixel, keine Mipmaps.
 */
export function createBlockAtlas(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_PX * ATLAS_TILES;
  canvas.height = TILE_PX;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(canvas.width, canvas.height);

  for (let tile = 0; tile < ATLAS_TILES; tile++) {
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const n = hash(tile, x, y);
        let base: RGB;
        if (tile === TILE_GRASS_TOP) base = pick(n, GREENS);
        // Breiteres Gras-Band: aus der Höhe sehen wir fast nur die Riser-Kante;
        // ein zu schmales Band lässt die Terrassen als braune Höhenlinien lesen.
        else if (tile === TILE_GRASS_SIDE) base = y < 6 ? pick(n, GREENS) : pick(n, BROWNS);
        else if (tile === TILE_DIRT) base = pick(n, BROWNS);
        // Bedrock: deutlich dunkler als Stein, damit der Lochboden als unzerstörbar lesbar ist.
        else if (tile === TILE_BEDROCK) base = hash(tile + 91, x >> 2, y >> 2) < 0.3 ? [0.16, 0.17, 0.19] : [0.24, 0.25, 0.27];
        // Erz: Stein mit kupferbraunen Flecken, damit es im Gestein sofort auffällt.
        else if (tile === TILE_ORE) base = hash(tile + 91, x >> 1, y >> 1) < 0.35 ? [0.62, 0.38, 0.2] : pick(n, GRAYS);
        // Werkbank: Holzbohlen mit dunklen Fugen und Werkzeug-Andeutung.
        else if (tile === TILE_WORKBENCH) base = y % 5 === 0 || x % 8 === 0 ? [0.22, 0.13, 0.06] : [0.5, 0.33, 0.17];
        else base = hash(tile + 91, x >> 2, y >> 2) < 0.2 ? [0.34, 0.35, 0.37] : pick(n, GRAYS);
        const mul = 0.88 + 0.24 * hash(tile + 7, x, y);
        const p = (y * canvas.width + tile * TILE_PX + x) * 4;
        img.data[p] = Math.round(Math.min(1, base[0] * mul) * 255);
        img.data[p + 1] = Math.round(Math.min(1, base[1] * mul) * 255);
        img.data[p + 2] = Math.round(Math.min(1, base[2] * mul) * 255);
        img.data[p + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  // Mipmaps gegen Aliasing: aus der Höhe werden 1-m-Terrassenkanten sonst zu
  // schwarzen Strichmustern (Nearest ohne Mipmaps stipplet die dünnen Riser).
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}
