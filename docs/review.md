# VOXELVERSE – Entscheidungen, Risiken & Wiederverwendung

**Rolle:** Lebendes Entscheidungsdokument (ADR-light) + Risikoregister. Ersetzt das ursprüngliche Konzept-Review; dessen Empfehlungen sind in [konzept.md](./konzept.md) eingearbeitet (Originalfassung in der Git-Historie, Commit `4ac366e`).
**Regel:** Architekturentscheidungen werden hier festgehalten, bevor sie implementiert werden. Die KI implementiert, entscheidet aber nicht eigenmächtig über Architektur. Änderungen an Entscheidungen: Zeile aktualisieren, Begründung anpassen, Datum notieren.

---

## 1. Entscheidungslog

| # | Thema | Entscheidung | Begründung | Stand |
| --- | --- | --- | --- | --- |
| E1 | Sprache/Build | TypeScript strict, Vite, Vitest | Typsicherheit für Koordinaten-/Chunk-Mathematik; Tests für reine Mathematik ab Tag 1 | 2026-12-20 |
| E2 | Prototyp-Radius | **1 km, konfigurierbar** (5 km als Option) | 31 km Umfang werden zu Fuß nie relevant; kleine Planeten sind dichter und schneller iterierbar; Krümmungsfehler bleiben unkritisch | 2026-12-20 |
| E3 | Darstellungsstufen | **Zwei** (Heightfield fern, Voxel nah), eine Sampling-Funktion | Drei Stufen sind eine zu viel; gemeinsames Sampling verhindert Auseinanderlaufen | 2026-12-20 |
| E4 | Terrain-Funktion | 3D-Noise auf dem Richtungsvektor der Einheitskugel | 2D-UVs pro Würfelfläche erzeugen Nähte an den 12 Kanten | 2026-12-20 |
| E5 | Quadtree | Implizit, top-down pro Frame; nie materialisieren | Bis zu ~67 Mio. Blätter/Fläche bei 5 km – Materialisierung ist unmöglich | 2026-12-20 |
| E6 | Greedy Meshing / Instancing | Optional, erst nach Messung | Greedy Meshing verträgt sich schlecht mit per-Vertex-AO; auf gekrümmten Chunks geringerer Nutzen | 2026-12-20 |
| E7 | Edits im Grob-LOD | **Nicht synchronisieren**; Basen als Kartenmarker | Wie Minecraft-Fernchunks; spart erhebliche Komplexität | 2026-12-20 |
| E8 | Physik | Keine Engine; eigene AABB/Sweep-Kollision + radiale Gravitation, Arcade-Flug | Voxel-Kollision ist einfacher als eine Engine mit „Welt-oben“-Annahme; beide Ausgangsprojekte nutzen keine Engine | 2026-12-20 |
| E9 | Schiff-Grid | Getrennt vom Planeten-Grid, nie verschmelzen; Landung per Pad-Snap/Abtastung | Keine allgemeine Voxel-vs-Voxel-Physik – das wäre ein eigenes Projekt | 2026-12-20 |
| E10 | Planetenbewegung | MVP statisch; gelandete Schiffe als Kinder des Planeten-Frames | Vermeidet Zielverfolgung/Frame-Wechsel; Bewegung frühestens später, langsam, mit Autopilot | 2026-12-20 |
| E11 | Worker-Transfer | Transferable ArrayBuffers; SharedArrayBuffer nur bei COOP/COEP-fähigem Host | Hosting-Abhängigkeit früh prüfen, sonst Standardweg | 2026-12-20 |
| E12 | Speicherung | IndexedDB: Seed + `worldgenVersion` + sparse Deltas (RLE/Palette) + Export/Import + `persist()`; Position planet-relativ. **Zwischenstand (2026-12-22):** localStorage, ein Key pro Welt (`saveKeyFor(seed, radius)`), Save enthält Radius; Schreibfehler werden im HUD angezeigt, Verlassen der Seite schreibt sofort | Noise-Änderungen machen alte Stände sonst kaputt; Browser können IndexedDB räumen; Quota-Fehler dürfen nicht still verschluckt werden | 2026-12-20 (Stand 2026-12-22) |
| E13 | GPU-Präzision | Floating Origin + kamera-relative Model-View-Matrizen | float32 ist planet-lokal unkritisch, in Orbit-Distanzen nicht mehr | 2026-12-20 |
| E14 | Wasser | Später: Sphäre bei R₀ + Unterwasser-Nebel | Billig, aber geplant statt ungeplant | 2026-12-20 |
| E15 | MVP-Umfang | Phasen 1–3 + Landung/Start; Story-Minimum (1 Wrack, 3 Logs, 1 Blaupause) | Alter 15-Punkte-MVP war Phase 1–4 in Miniatur; Story-MVP jetzt deckungsgleich mit konzept.md §9 | 2026-12-20 |
| E16 | Story-Prämisse | Idee 1 „Erben der Expedition“, angereichert mit Story 2/3; Kryoschlaf erklärt die Jahrhunderte | Siehe [story-review.md](./story-review.md) | 2026-12-20 |
| E17 | Chunkgröße | **32³** (Fallback 16³ verworfen) | S3 headless gemessen: ⌀ ~4 ms, max ~6 ms (JIT-warm) ≤ 10-ms-Budget; dichtes (CHUNK+2)³-Volume + vorberechnete Warp-Richtungen statt String-Keys pro Zelle | 2026-12-20 |
| E18 | Worker-Transfer konkret | Transferable ArrayBuffers, Worker-Pool (≤ 3), Edit-Snapshot pro Request | Kein COOP/COEP nötig; stateless Requests vermeiden veralteten Worker-Zustand; Versions-Guard im Manager verwirft alte Ergebnisse | 2026-12-20 |
| E19 | Masken-Metrik | Heightfield-Maske + Blend-Ring werden aus der Voxel-Abdeckung in **Bogenmaß → Sehnenlänge** umgerechnet (`core/maskMetric.ts`), nie Planar-Meter direkt ins Uniform | `coveredRadius` ist Face-Grid-Planarmaß, der Shader vergleicht 3D-Sehne; auf R = 200 m discardierte das die glatte Kuppel 75 m über die Voxel-Kappe hinaus (Orbit: Sägezahn + Himmelsring). Zu klein = harmlos (Voxel verdeckt Heightfield), zu groß = Loch | 2026-12-21 |
| E20 | Quadtree-Zeitpunkt | Quadtree, Skirts und LOD-Ring (2/4/8 m) kommen in **Phase 2**, nicht Phase 1 | Phase 1 erreicht ihr DoD ohne Quadtree (60 fps, rissfrei); gebraucht wird er erst für den Übergang Orbit ↔ Boden | 2026-12-22 |

**Noch offen (bewusst):** AO ja/nein (in S2 messen) · konkrete Chunk-Key-/Adjazenz-Implementierung (S2, Spec-Entwurf vorhanden) · Hosting COOP/COEP (nur noch relevant, falls später SharedArrayBuffer gewünscht; Transferable läuft ohne) · Reisezeiten-Gefühl (Phase 4).

### Offene Ideen (nicht entschieden, nichts davon eingeplant)

**I1 – Lokale gerade Raster unter der Oberfläche** *(2026-12-22)*
In einem abgegrenzten Bereich liegt statt des Planetenrasters ein gerades XYZ-Raster mit überall 1-m-Blöcken.
- Passt zu: unterirdischen Anlagen, Stationen, gebauten Höhlen. Weniger zu weit verzweigten, frei abbaubaren Naturhöhlen.
- Zu klären: Naht (beide Raster passen nicht Block auf Block → feste Hülle, Übergang per Schacht/Tunnel/Schleuse) · Schwerkraft (64 m breiter Boden in 100 m Tiefe bei R = 1 km wirkt am Rand ≈ 2° schräg → ggf. „unten“ im Bereich senkrecht zum Raster) · Speicherung der Edits pro Raster.
- Für Naturhöhlen bis ≈ 128 m Tiefe reicht voraussichtlich das Planetenraster (Säulen höchstens ≈ 13 % schmaler als an der Oberfläche).

**I2 – Sonderbehandlung der acht Würfelecken** *(2026-12-22)*
An den Ecken treffen sich drei statt vier Säulen; die Blöcke sind dort schiefe Rauten mit knapp 0,5 m Seitenlänge. Idee: dort ebenfalls ein lokales Raster einsetzen.
- Grenze: Die Unregelmäßigkeit verschwindet damit nicht, eine Kugel lässt sich nicht lückenlos nur mit „vier an jeder Ecke“ kacheln. Sie wandert an die Naht des Einsatzes, hier offen an der Oberfläche.
- Alternative mit weniger Aufwand: an die Ecken feste, nicht bebaubare Landmarken setzen (Felsnadel, Krater, See, Ruine mit eigenem geraden Raster wie I1).

## 2. Risikoregister

| Risiko | Auswirkung | Frühwarnsignal | Mitigation / Experiment |
| --- | --- | --- | --- |
| **Cube-Sphere + Voxel + LOD** (höchstes Risiko) | Kernmechanik scheitert, Projekt kippt | Cracks an Kanten, LOD-Pops, Baum-Explosion | Spike **S2** zuerst; Rotationstabellen + Tests; impliziter Quadtree; Skirts |
| Streaming überlastet Hauptthread | Ruckler beim Anflug, „nahtlos“ scheitert | Frame-Zeit > 8 ms beim Landeanflug | Spike **S3**; Generation-Horizont; Notbremse (Anflug verlangsamen); Fallback 16³/128 m |
| Präzision/Jitter in Orbit-Distanzen | Wackelnde Geometrie, unspielbare Landung | Jitter ab > 10 km Distanz | Spike **S4**; Floating Origin + kamera-relative Matrizen (E13) |
| Koordinatenmodell falsch gewählt | Teurer Rewrite in Phase 2+ | Bewegung/Kamera instabil auf der Kugel | Spike **S1** ohne Voxel; [spec/coordinates.md](./spec/coordinates.md) vor Phase 1 festschreiben |
| Umfang („Dream Game“) | Projekt endet nie | Phase 3 dauert > 4 Wochen | MVP-Disziplin (E15); Phasen-Gates; Nicht-Ziele in konzept.md §9 |
| Save-Inkompatibilität | Spielstände verloren | Noise-Refactor ohne Versions-Bump | `worldgenVersion` + Migration + Export (E12); Roundtrip-Test |
| Softlock (Treibstoff/Schiff) | Frust, verlorene Stände | Tester strandet ohne Rückweg | Anti-Softlock-Paket (konzept.md §6) ab Phase 3 |
| Wiederverwendung überschätzt | Phase 0 wird zur Neuentwicklung getarnt als „Integration“ | Flache-Welt-Annahmen in Elmocraft-Code | Realitätscheck unten; Kern neu bauen, Gameplay/UI übernehmen |

## 3. Wiederverwendung der Ausgangsprojekte (Realitätscheck)

Beide: Three.js + Vite, eigene fbm-Noise, Web Worker, IndexedDB/localStorage, keine Physik-Engine, kein React.

| Projekt | Gut wiederverwendbar | Warnung |
| --- | --- | --- |
| **Elmocraft** (`/games/voxel/`) | Blockdefinitionen, Inventar-/Crafting-Logik, Hotbar/UI-Muster, Save-Layer, Menüs | Flache Weltannahmen (Fog, Licht, Kollision, Weltkoordinaten) nicht blind übernehmen |
| **Frontier** (`/games/elmos-sky/`) | Flug, Atmosphäre, Kameragefühl, Settings-UI, Key-Rebinding, **konfigurierbarer Planetenradius** (ideal für Prototyp-Tests) | Sphere/Icosahedron ≠ Cube-Sphere-Voxel; Fluggefühl ja, Geometrie nein |

**Neu zu entwickeln (nicht in beiden vorhanden):** Cube-Sphere-Voxel-Chunks, Quadtree-LOD, Floating Origin, gemeinsame Terrain-Sampling-Funktion, Koordinatenhierarchie, Streaming. Phase 0 ist daher kein bloßes Zusammenführen – der Kern ist Neuentwicklung.

## 4. Antworten auf die früheren offenen Fragen

| Frage | Entscheidung |
| --- | --- |
| Edits → Grob-LOD | Nicht synchronisieren; Kartenmarker (E7) |
| Quadtree ↔ Voxel-Chunks | Voxel-Blätter = Quadtree-Blätter auf Maximaltiefe; darüber Heightfield (E3/E5) |
| Auflösung ↔ Planetengröße | Block bleibt logisch 1 m; LOD über 1/2/4/8 m, verankert am Maximaltiefe-Gitter |
| Bewegliche Schiffe | Eigenes Rigid-Grid, Pad-Snap, Abtastung (E9) |
| Weltzustand/Speicherung | Seed + Version + sparse Deltas + Export + persist() (E12) |
| Wiederverwendung | Elmocraft → Gameplay/Save/UI; Frontier → Flug/Settings; Kern neu (Abschnitt 3) |
