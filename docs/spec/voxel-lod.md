# VOXELVERSE – Voxel-LOD-Ring (2/4/8 m) · Plan

**Status (Stand 2026-12-23):** Alle sieben Schritte im Code, Ringmanager in `main.ts` verdrahtet (`RINGS_ACTIVE = true`). Browser: Ringe geladen, bei 200 m mit Ring-Debug sauberer Übergang Heightfield ↔ Ring an 232 m, Fein ↔ Ring nur indirekt geprüft (Fein-Ebene oberhalb 110 m ausgeblendet, unter 110 m verdeckt Gelände die Grenze). Entscheidungen mit Abweichungen siehe unten.
**Kontext:** [konzept.md](../konzept.md) §4 (LOD 1/2/4/8 m) · [coordinates.md](./coordinates.md) §1, §3, §5 · [entwicklungsplan.md](../entwicklungsplan.md) Phase 2 · E5, E7, E20.

---

## 1. Ziel

Jenseits des Voxel-Sichtradius (200 m, 1-m-Blöcke) sollen Voxel-Chunks in gröberen Blockgrößen erscheinen: Ring 1 mit 2 m, Ring 2 mit 4 m, Ring 3 mit 8 m. Heute zeigt dort das glatte Heightfield (Quadtree-LOD, geomorphed) die Landschaft. Der Ring macht die Ferne im Voxel-Stil lesbar und hält den Übergang zur Voxel-Nähe ohne Risse und ohne sichtbare Sprünge.

**Nicht Ziel:** Edits im Ring (E7 – Basen erscheinen als Kartenmarker), Physik/Kollision im Ring, Speicherung im Ring.

## 2. Entscheidungen (vorgeschlagen, zu bestätigen)

| # | Frage | Vorschlag | Begründung |
|---|---|---|---|
| L1 | Blockgröße pro Ring | 2 m / 4 m / 8 m, Ringe bei 200–320 m, 320–500 m, 500–800 m | Verdopplung je Ring; Fog liegt heute bei 205 m und muss mitwachsen (siehe L6) |
| L2 | Inhalt | Nur Terrain, aus `baseBlock` auf dem Stride-Gitter, ohne Edits | E7; spart Edit-Sync, deterministisch |
| L3 | Chunk-Gitter | Ein Chunk je Ebene = 32³ Blöcke der Ebene, also 64/128/256 m Kantenlänge | Wiederverwendung von Face-Grid, Chunk-Key und Adjazenz |
| L4 | Nähte zwischen Ebenen | Vertikale Skirts am Chunkrand (wie Heightfield), zusätzlich Oberkanten am Ringrand auf Heightfield-Höhe gestuft | Keine T-Junction-Risse ohne Neu-Triangulierung der Nachbarn |
| L5 | Übergang Ring ↔ Heightfield | Maske des Heightfields wächst auf den äußeren Ringradius; Blend-Ring wie heute | Vermeidet Z-Fighting zwischen Blöcken und Heightfield |
| L6 | Fog/Horizont | Fog-Ende mit dem äußeren Ringradius skalieren | Sonst sieht man Ringe nie |
| L7 | Fade bei Höhe | Ring verschwindet wie Voxel über `voxelFade` (ab ~110 m Höhe) | Gleicher Mechanismus, kein neuer Pfad |

Offen (Entscheidung nötig): **L1-Radien** und ob der Ring im Orbit-Anflug sichtbar sein soll (dann braucht es Fade-Logik zum Ring statt nur zum Voxel-Nahbereich).

## 3. Schritte

Jeder Schritt endet mit Tests grün und einem Commit auf einem eigenen Branch.

1. **Blockgröße im Mesher** (`voxel/meshData.ts`): Parameter `step` (1, 2, 4, 8). Block-Koordinaten werden mit `step` skaliert, Face-Maße dividiert. Tests: Step 1 bleibt bit-identisch zum heutigen Stand.
2. **Terrain-Sampling im Stride** (`voxel/world.ts`, `chunkWorkerCore.ts`): `baseBlock` auf dem Gitter mit Schritt `step`, ohne Edits. Tests: Determinismus, Ebenen-Kohärenz (Oberfläche auf 2-m-Gitter ≈ 1-m-Oberfläche ± 1 Block).
3. **Chunk-Protokoll**: `ChunkRequest` um `lod` erweitern; Cache-Schlüssel `(face, cx, cy, cz, lod)`. Edits-Revision nur für Ebene 1 relevant.
4. **Ring-Auswahl im Manager** (`voxel/manager.ts`): analog zum Quadtree – welche Chunks in welcher Ebene, nach Kameradistanz, Hysterese gegen Flackern. Tests: Partition ohne Lücken/Überlappung, wie `lodSelection`.
5. **Nähte**: Skirts am Chunkrand zur gröberen Nachbarebene; Tests analog `planetMesh.test.ts` (Skirt-Vertex-Zahl, Richtung).
6. **Maske und Fog** (`main.ts`, `core/maskMetric.ts`): `coveredRadius`/Maske/Fog auf den äußeren Ringradius. Tests: Maskenradius ≥ Abdeckung.
7. **Browser-Abnahme**: Anflug aus dem Orbit, Blick über die Ringe, Sichtprüfung auf Lücken und Flackern, Frame-Zeit. Messung mit `popMetric`-Prinzip für Ebenenwechsel.

## 3a. Abweichungen und Umsetzung (Stand 2026-12-23)

- **L1 Innenrand:** Band 1 beginnt bei der Feinreichweite (232 m), nicht bei 200 m, damit Fein- und Ringmanager nicht überlappen (`world/lodRings.ts`, `FINE_OUTER_M`).
- **Harte Grenzen statt Mittelpunkt-Auswahl:** Jedes Band verwirft Fragmente außerhalb seiner Sehnengrenzen im Shader (`world/bandHole.ts`). Die Chunk-Auswahl reicht eine halbe Chunk-Diagonale über die Grenze (`core/bandSelect.ts`), damit nichts fehlt. Ohne diese Maßnahme entstand Z-Fighting an den Grenzen (Befund im Ring-Debug).
- **L7 Fade:** Ringe blenden wie die 1-m-Blöcke bei **40–110 m** aus; darüber zeigt allein das Heightfield den Planeten. Der frühere Ring-Fade bei 400–1000 m ergab einen groben Blockring um ein glattes Zentrum.
- **Maske:** richtet sich nach den geladenen Chunks (`maskCoverageM`); ein Ring zählt erst, wenn alles innerhalb seines Innenrands gemesht ist. So entstehen beim Fliegen keine Löcher zum Himmel.
- **Debug:** `?orbit=H&ringborder=M` richtet den Blick auf eine Bandgrenze, `?ringdebug` färbt die Bänder (rot 2 m, grün 4 m, blau 8 m). HUD-Zeile „Ringe“ zeigt geladene/gewünschte Chunks je Band. Taste **O** blendet die Checkliste aus.
- **Offen:** Fein ↔ Ring bei unter 110 m aus Nahansicht; Speicher mit drei zusätzlichen Worker-Pools; Durchsatztests im Vollauf zeitweise über dem 5-s-Timeout (laufen einzeln grün). Merge nach `main` steht aus.

## 4. Risiken

- **Kantenübergreifende Nachbarn** (Würfelkanten/Ecken) bei unterschiedlicher Blockgröße: Rotationstabellen der Adjazenz müssen für Stride-Gitter gelten. Gegenprobe: Naht-Test an allen 12 Kanten und 8 Ecken mit gemischten Ebenen.
- **Speicher/Arbeit**: Ring 3 mit 8 m deckt viele Chunks ab. Budget je Frame wie beim Heightfield (6 ms), Worker-Queue begrenzen.
- **Sichtbare Stufen** an Ebenengrenzen: Skirts reichen für Risse; Sprünge in der Blockgröße bleiben sichtbar und sind beabsichtigt – aber nur, wenn sie nicht flackern.
- **Heightfield-Stitching** (Mask-Blend, Vertex-Displacement) gilt nur für 1-m-Oberkanten; für Ringe braucht es eine eigene Blendstufe oder die Ring-Oberkante liegt bewusst unter dem Heightfield.

## 5. Nicht in diesem Plan

Atmosphäre, Streaming-Notbremse, Kollision im Ring, Speicherung ringförmiger Änderungen (E7 bleibt).
