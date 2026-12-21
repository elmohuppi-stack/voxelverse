# VOXELVERSE – Koordinaten- und Welt-Spezifikation (festgeschrieben)

**Status:** Festgeschrieben 2026-12-21 – S1/S2/S3/S4 sind im Browser bestanden, die Konstanten haben sich als tragfähig erwiesen. Änderungen ab jetzt nur noch mit Eintrag in [review.md](../review.md) (Entscheidungstabelle).
**Kontext:** [konzept.md](../konzept.md) §4–5 · [Entscheidungen E2–E5, E13, E17, E18](../review.md)

---

## 1. Einheiten und Konstanten

- 1 Einheit = 1 Meter. Blockgröße logisch 1 m; LOD-Stufen 1/2/4/8 m.
- Prototyp-Planet: Radius R = 1000 m (konfigurierbar, 1–5 km).
- Chunk: 32³ Blöcke (in S3 entschieden, E17: ⌀ ~4 ms/Chunk ≤ 10-ms-Budget; Fallback 16³ verworfen). Sichtradius 1 m-Voxel: 200 m.
- Orbit-Höhe: 10–30 km. Floating-Origin-Rebase-Schwelle: 10 km Kameradistanz zum aktuellen Origin (Richtwert, in S4 messen).

## 2. Bezugssystem-Hierarchie

```
Welt (origin-rebased, float64 auf CPU)
└── Planet-lokal (Ursprung = Planetenmittelpunkt, float32 GPU-tauglich bis ~5 km)
    └── Face-Grid (Face-ID 0–5 + ganzzahlige i, j, k auf der Würfelfläche)
        └── Chunk-lokal (0–31 pro Achse)
Schiff-lokal (eigenes XYZ-Grid, Kind des Planeten-Frames wenn gelandet)
```

- **Weltkoordinaten** existieren nur auf der CPU (float64) und werden pro Frame origin-rebased; die GPU sieht ausschließlich kamera-relative Positionen (kamera-relative Model-View-Matrizen, E13).
- **Planeten-lokal:** alles Planetennahe (Terrain, Spieler, gelandete Schiffe) wird relativ zum Planetenmittelpunkt gerechnet. Planeten sind im MVP statisch (E10).
- **Spielerposition speichern:** planet-lokal + Face-ID, nie Weltkoordinaten.
- **Schiffe:** eigenes Rigid-Grid, nie mit dem Planeten-Grid verschmelzen (E9). Im Flug Kind des Welt-Frames, gelandet Kind des Planeten-Frames.

## 3. Cube-Sphere und Face-Grid

- 6 Faces: +X, −X, +Y, −Y, +Z, −Z. Jedes Face ist ein quadratisches Grid der Kantenlänge N (N = 2^maxDepth, bei R = 1 km und 1-m-Blöcken ≈ 2048, maxDepth ≈ 11).
- Mapping Face-UV (u, v ∈ [−1, 1]) → Richtungsvektor: `dir = normalize(faceNormal + u * faceTangentU + v * faceTangentV)`. Oberflächenpunkt = `dir * (R + höhe)`.
- **Terrain-Sampling:** `height(dir, seed)` = fbm-3D-Noise auf dem Einheits-Richtungsvektor (E4). Dieselbe Funktion speist Heightfield-Mesh und Voxel-Chunks (E3). Keine 2D-UV-Noise pro Face.
- **Chunk-Key:** `(faceId, cx, cy, cz)` mit ganzzahligen Chunk-Koordinaten im Face-Grid; Edit-Overlay keyed identisch.
- **Adjazenz:** Nachbarn über die 12 Würfelflächen-Kanten und 8 Ecken brauchen vorberechnete Rotationstabellen (24 Orientierungen). Tabelle einmal erzeugen, mit Vitest gegen alle Kanten/Ecken testen (S2-Abbruchkriterium: 0 Cracks).
- **LOD:** impliziter Quadtree, top-down pro Frame nach Kameradistanz (E5). Voxel-Blätter = Blätter auf Maximaltiefe; darüber Heightfield-Mesh. Übergänge mit Skirts gegen T-Junctions. Chunks lokal flach (Pfeilhöhenfehler 32er-Chunk ≈ 13 cm bei R = 1 km).

## 4. Floating Origin

- Origin liegt kameranahe; überschreitet die Kamera die Rebase-Schwelle, werden alle Welt-Positionen um den Delta-Vektor verschoben (CPU, float64). Planeten-Ursprünge mitführen.
- GPU: Positionen immer relativ zur Kamera uploaden; keine absoluten Weltkoordinaten in Shader-Uniforms.
- Validierung S4: Orbit 30 km → Landung, kein sichtbares Jittern, Landepunkt reproduzierbar (≤ 1 Block Abweichung bei wiederholtem Anflug auf denselben Punkt).

## 5. Edit-Overlay und Speicherung

- Edits werden als sparse Deltas pro Chunk gespeichert: `(chunkKey, [blockIndex, blockId]…)` bzw. RLE/Palette (E12). Das Original-Terrain wird nie überschrieben, sondern regeneriert + Overlay angewendet.
- Save enthält: System-Seed, `worldgenVersion`, Delta-Chunks, Entities (planet-relativ), Inventar, Spielerposition (planet-lokal + Face).
- Edits erscheinen **nicht** im Grob-LOD (E7); Basen als Kartenmarker.
- Roundtrip-Test (Vitest): generieren → editieren → speichern → laden → identisches Mesh.

## 6. Validierungs-Checkliste (Phase 0)

- [x] S1: Läufer auf Heightfield-Kugel, radial gravitierend, stabile Kamera, 60 fps *(Browser-Check 2026-12-20)*
- [x] S2: Voxel-Chunks auf allen 6 Faces, 0 Cracks an 12 Kanten + 8 Ecken, Edit bleibt nach Reload *(Testplanet-Check 2026-12-21, F4-Zonenoverlay; Edits quer über Kante/Ecke)*
- [x] S3: 32³-Chunk ≤ 10 ms im Worker; 200 m Streaming ohne Ruckler *(headless ⌀ 4 ms; Browser 2026-12-21 `374/374 · Queue 0 · ⌀ 2,0 · max 3,7 ms · FPS 60`)*
- [x] S4: Orbit → Landung ohne Jitter, reproduzierbarer Landepunkt *(Browser-Check 2026-12-20)*
- [x] Noise-Determinismus: gleicher Seed + gleiche Version ⇒ identisches Terrain (Vitest)
