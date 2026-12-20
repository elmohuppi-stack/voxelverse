# VOXELVERSE – Review des Konzepts

**Gegenstand:** [konzept.md](./konzept.md) (Konzept-Commit `3f86231`)  
**Grundlage:** Vollständige Prüfung des Konzepts sowie stichprobenartige Analyse der beiden Ausgangsprojekte  
(`games.elmarhepp.de/games/voxel/` = Elmocraft, `games.elmarhepp.de/games/elmos-sky/` = Frontier)  
**Art des Dokuments:** Bewertung, Risikoanalyse und Empfehlungen  
**Verwandte Dokumente:** [story-ideas.md](./story-ideas.md) (Original-Story-Ideen), [story-review.md](./story-review.md) (Story-Review und gewählte Prämisse)

---

# 1. Kurzfazit

Das Konzept ist überdurchschnittlich sauber und ehrlich: klare Vision, explizite Nicht-Ziele, Phasen mit spielbarem Ergebnis, die richtigen technischen Stichworte (Floating Origin, Greedy Meshing, Web Worker, dynamisches LOD, Seeds, IndexedDB) und eine prüfbare Erfolgsdefinition in §13.

Das Hauptrisiko liegt nicht im Konzept, sondern in einer einzigen technischen Kernaufgabe: **modifizierbare kubische Voxel auf einer Kugel, nahtlos mit LOD bis in den Orbit**. Sie ist der ehrgeizigste Teil des Projekts und wird im Konzept noch unter „Phase 1“ und „Phase 2“ versteckt, obwohl sie der eigentliche Machbarkeitsbeweis ist. Zweitgrößtes Risiko ist der **Umfang**: Mining, Crafting, Building, Schiffe, Planeten, Basen und Weltraum zusammen sind das klassische „Dream Game“-Muster.

**Kurzurteil:** Konzept behalten – aber (1) die Kernmechanik als erstes Risiko sichtbar machen und mit Spikes beweisen, (2) Zahlen ins Dokument bringen (Performance-Budget, Maßstab, Fortschritt, Definition of Done), (3) fehlende Querschnittsthemen ergänzen (UI, Audio, Onboarding, Save-Versionierung, Anti-Softlock).

---

# 2. Was überzeugt

- **Klare Spielidee und Vorbilder:** Die Referenzen (Minecraft, No Man's Sky, Space Engineers, Astroneer, Subnautica) sind nicht nur genannt, sondern in Mechanik-Kapitel übersetzt.
- **Konkrete Gameplay-Schleife** (§3 inkl. Beispiel Wüstenplanet → Legierung → Antrieb → weiterer Planet): genau die Art Fortschrittsdenke, die Sandbox-Spiele zusammenhält.
- **Explizite Nicht-Ziele** (§8) und „Singleplayer zuerst“ (Kopfzeile, §10): sehr diszipliniert.
- **Phasen mit spielbarem Ergebnis** statt reiner Feature-Liste; die „Definition des Projekterfolgs“ (§13) ist ein schöner, prüfbarer Vertical-Slice-Test.
- **Gemeinsame Terrain-Daten für Smooth- und Voxel-Darstellung** (§4.2): der richtige und wichtige Grundsatz.
- **Offene Fragen werden benannt** (§11) statt weggeschrieben.
- **Wiederverwendung statt Copy-Paste** (§6.1, §6.5) und „erst prüfen, dann entscheiden“.
- **Ehrliche Verortung im Browser** (§1, §2.1): bewusste Vereinfachung statt Physik-Simulation.

---

# 3. Was schwierig ist – technisch

## 3.1 Der Kern: Cube-Sphere + Voxel + Quadtree-LOD (höchstes Risiko)

Das Konzept unterschätzt, wie viele Details hier zusammenkommen:

- **Würfelkanten-Adjazenz:** 6 Würfelflächen mit 12 Kanten und 8 Ecken. Nachbar-Chunks über Kanten und Ecken brauchen vorberechnete Rotationstabellen (24 Orientierungen). Klassische Fehlerquelle, braucht Tests.
- **Quadtree-Tiefe:** Bei 5 km Radius und 1-m-Blöcken braucht man rund 13 LOD-Stufen pro Würfelfläche. Der Baum darf **nicht** materialisiert werden (bis zu ~67 Mio. Blätter pro Fläche auf maximaler Tiefe) – es muss ein impliziter Auswahlpass (CDLOD-artig, top-down pro Frame) sein.
- **Krümmung:** Der Pfeilhöhenfehler eines 1-m-Blocks liegt bei 5 km Radius bei ~25 µm, pro 32er-Chunk bei ~2,6 cm. Chunks dürfen also lokal als flach behandelt werden. Das sollte **im Konzept stehen**, weil es die Sorge vor „gekrümmten Blöcken“ auflöst.
- **Greedy Meshing widerspricht** per-Vertex-Ambient-Occlusion und Ebenheit und verliert auf gekrümmten Chunks Wirkung. Nicht als Vorgabe festschreiben, sondern „optional, gemessen“.
- **Drei Darstellungsstufen** (Smooth-Sphere → Terrain-Meshes → Voxel-Chunks) sind eine zu viel. Zwei Stufen (Heightfield-Mesh fern, Voxel-Chunk nah), gespeist aus derselben Sampling-Funktion, sind deutlich weniger Code.
- **Änderungen im Grob-LOD:** §11 nennt das selbst. Empfehlung: bewusst **nicht** synchronisieren (wie Minecraft-Fernchunks); Basen stattdessen auf der Karte markieren. Das spart viel Komplexität.
- **Terrain-Funktion:** 3D-Noise auf dem **Richtungsvektor** (Einheitskugel) statt 2D-UV pro Würfelfläche – sonst entstehen sichtbare Nähte an den 12 Kanten.
- **Ozeane/Wasser** (in §2.1 und §12 erwähnt) haben keinen Technik-Eintrag. Eine Wasser-Sphäre bei Radius R₀ plus Unterwasser-Nebel reicht, sollte aber geplant sein.
- **Nahtstellen im Mesh:** T-Junctions zwischen LOD-Stufen brauchen Skirts oder Stitching; das muss als Standardtechnik im Plan stehen.

### Zahlen zum Maßstab (Richtwerte)

| Kenngröße | 5 km Radius | 1 km Radius |
| --- | --- | --- |
| Oberfläche (4πR²) | ≈ 314 Mio. m² | ≈ 12,6 Mio. m² |
| Umfang (2πR) | ≈ 31,4 km | ≈ 6,3 km |
| Pfeilhöhenfehler pro 1-m-Block (b²/8R) | ≈ 25 µm | ≈ 125 µm |
| Pfeilhöhenfehler pro 32er-Chunk | ≈ 2,6 cm | ≈ 13 cm |
| Quadtree-Tiefe für 1-m-Blöcke | ≈ 13 | ≈ 11 |
| float32-Auflösung bei Planet-Entfernung | ≈ 0,6 mm | ≈ 0,12 mm |

Konsequenz: Bei 5 km Radius hat der Spieler 314 Mio. Oberflächenblöcke – dauerhaft sichtbar sind nur ~126.000 Säulen in 200 m Radius (8 Mio. Blöcke ≈ 8–16 MB). Alles darüber muss LOD sein (2 m / 4 m / 8 m Blöcke). Ein **Performance-Budget mit Zahlen** gehört ins Konzept.

---

## 3.2 Maßstab, Präzision, Bezugssysteme

- **Entfernungen fehlen komplett:** 5-km-Planeten plus realistische Orbitabstände ergeben unspielbare Reisezeiten. Es braucht eine komprimierte Maßstabstabelle (z. B. Orbitradius 50–300 km, Reisegeschwindigkeit im km/s-Bereich, Reisezeit 30–90 s inkl. Autopilot).
- **Bewegen sich Planeten?** Das Konzept lässt offen, ob Planeten auf Umlaufbahnen laufen und rotieren. Davon hängt fast alles ab (Zielverfolgung, gelandete Schiffe, Frame-Wechsel). Klare Empfehlung für den MVP: Planeten statisch oder sehr langsam bewegt, optional Autopilot; gelandete Schiffe sind Kinder des Planeten-Frames.
- **Koordinatenhierarchie fehlt als Spezifikation:** Weltkoordinaten (origin-rebased) → Planeten-lokal → Face-Grid (Face-ID + ganzzahlige i, j, k) → Chunk-lokal. Floating Origin ist genannt, die Spezifikation dazu nicht. Das ist das zentrale Designdokument des Projekts.
- **GPU-Präzision:** float32 planet-lokal ist bei 5 km unkritisch (~0,6 mm), bei 100 km Orbit (~1,2 cm) plus Shader-Jitter aber nicht mehr. Kamera-relative Model-View-Matrizen sind Pflicht.
- **Physik-Engine nicht entschieden:** §6.5 nennt keine, die beiden Ausgangsprojekte nutzen ebenfalls keine. Für Voxel-Kollision und Arcade-Flug ist eine eigene, schlanke Lösung (AABB/Sweep + Radialgravitation) einfacher als eine Engine mit „Welt-oben“-Annahme.

## 3.3 „Nahtlos ohne Ladebildschirm“

Machbar, aber nur mit klarem Generation-Horizont (Chunks werden ab einer bestimmten Höhe vorab erzeugt), festem Frame-Budget und einer Notbremse (Landeanflug verlangsamen statt ruckeln). SharedArrayBuffer würde COOP/COEP-Header auf dem Host erfordern – andernfalls Transferable ArrayBuffers planen. Beides früh entscheiden.

## 3.4 Bewegliche Voxel-Strukturen (später)

Richtig erkannt (§6.4), aber die harte Regel fehlt: **Schiff-Grid und Planeten-Grid nie verschmelzen lassen**. Keine allgemeine Voxel-vs-Voxel-Physik. Landung per Snap auf ein Landepad, Kollision per Abtastung der Oberfläche.

## 3.5 Speicherung

IndexedDB ist richtig, aber es fehlen:

- `worldgenVersion` im Save (ändert sich die Noise-Funktion, sind alle Spielstände kaputt – das passiert garantiert),
- Delta-Format (sparse, RLE/Palette),
- Export/Import und Schema-Migration,
- `navigator.storage.persist()` (Browser können IndexedDB sonst räumen),
- Speichern der Spielerposition relativ zum Planeten (nicht in Weltkoordinaten).

---

# 4. Was schwierig ist – spielerisch und konzeptionell

- **MVP widerspricht den Phasen.** Die 15 MVP-Punkte (§8) sind im Grunde Phase 1–4 in Miniatur (inkl. Schiff, Flug, Mining, Crafting, Basis, Speichern). „Bewusst klein“ ist das nicht. Besser: MVP = Phase 1–3 (laufen, minen, bauen, speichern) plus Schiff nur als Landung/Abheben – oder explizit zwei Vertical Slices VS1/VS2.
- **Fehlende Kapitel:** UI/HUD/Inventar/Crafting-Oberfläche, **Audio** (komplett abwesend – bei einem Weltraumspiel mit großem Atmosphärenanteil), Steuerung/Keybinds, Onboarding/„erste 15 Minuten“, Einstellungen/Qualitätsstufen/Barrierefreiheit, Lokalisierung (DE/EN von Anfang an kostet fast nichts), Tests/CI, Lizenzen/Assets.
- **Anti-Softlock fehlt:** Was passiert bei leerem Treibstoff? Spieler im Block festgefahren? Schiff zerstört? Lösungen: Notfall-Treibstoff aus Eis/Wasser, „Bergung zur Basis“, Unstuck-Befehl, Schiff nie endgültig zerstörbar.
- **Fortschritt ist nur als Beispiel ausformuliert** (§3). Eine kleine Upgrade-Tabelle (Werkzeugstufe ↔ Erz, Antriebsstufe ↔ erreichbarer Planet) und **Blaupausen über Fundorte/Scanner** (Subnautica-Muster) verbinden Erkundung mit einem konkreten „Dafür“.
- **Gefahr/Spannung:** Es gibt weder Gegner noch Gefahren noch Story. Das ist für den MVP in Ordnung, aber die Frage „Warum erkunden?“ muss über Fundorte, Blaupausen und seltene Biome beantwortet werden. Der gewählte Erzählrahmen (verschollene Expedition, siehe [story-review.md](./story-review.md)) beantwortet das über Fundorte, Logs und Blaupausen.
- **„KI-gestützte Entwicklung“** (Prinzip 8) ist gut, aber es fehlt: „Risiko zuerst“ (riskanteste Technik vor Content beweisen) und „KI trifft keine Architekturentscheidungen ohne ADR“.

---

# 5. Wiederverwendung der Ausgangsprojekte – Realitätscheck

Analyse der ausgelieferten Build-Bundles (minifiziert, daher Näherung): Beide Projekte nutzen **Three.js + Vite-Bundle, eigene fbm-Noise, Web Worker, IndexedDB/localStorage, keine Physik-Engine, kein React**.

- **Elmocraft (`/games/voxel/`)**: flache Chunk-Voxel-Engine, Survival/Kreativ, Inventar/Hotbar, Crafting, Tiere, Essen, Menüs/Optionen, URL-Parameter-Seeds, Debug-Anzeige. Sehr gut wiederverwendbar für **Blockdefinitionen, Inventar-/Crafting-Logik, Hotbar/UI-Muster, Save-Layer, Menü-System**.
- **Frontier (`/games/elmos-sky/`)**: Planetenkugel (Sphere/IcosahedronGeometry), „Mira“ mit **einstellbarem Planetenradius** (wird neu gebaut, Schiff und Spielfigur bleiben stehen), Freiflug, „Gestrandet“-Modus, künstlicher Horizont, Grafik-Presets, Key-Rebinding. Sehr gut wiederverwendbar für **Flug, Atmosphäre, Kameragefühl, Settings-UI** – und der Radius-Neubau ist ideal für Prototyp-Tests.

**Nicht in beiden vorhanden:** Cube-Sphere-Voxel-Chunks, Quadtree-LOD, Floating Origin, gemeinsame Terrain-Sampling-Funktion. Phase 0 ist also kein bloßes „Zusammenführen“ – der Großteil des Fundaments (Koordinaten, Chunking auf der Kugel, Streaming) ist **Neuentwicklung**. Bei der Wiederverwendung ist vor flachen Weltannahmen zu warnen (Fog, Licht, Kollision, Weltkoordinaten).

---

# 6. Empfehlungen (priorisiert)

## P0 – vor Beginn von Phase 1

1. **Risiko-Spikes, je 2–5 Tage, mit Abbruchkriterien:**
   - **S1 – Koordinaten & Kamera:** Kugel + Läufer mit radialer Gravitation auf Heightfield (1–2 km, **ohne Voxel**). Beweist Koordinaten, Kamera und Bewegung billig.
   - **S2 – Cube-Sphere-Voxel:** Voxel-Chunks auf der Kugel (künstlich kleiner Radius), Seam-/T-Junction-Test über alle 12 Kanten, Greedy Meshing vs. AO messen.
   - **S3 – Streaming:** Worker-Durchsatz (ms pro 32³-Chunk), 60 fps bei 1080p auf Zielhardware.
   - **S4 – Floating Origin:** Orbit (~100 km) → Landung, Jitter- und Präzisionsmessung.
2. **`docs/spec/coordinates.md`:** Bezugssystem-Hierarchie, Einheiten, LOD-Tiefe, Cube-Face-Adjazenz, Chunk-Key, Edit-Overlay.
3. **Performance-Budget-Tabelle** mit konkreten Zielwerten (Vorschlag):
   - 60 fps bei 1080p auf mittlerer Hardware, Hauptthread ≤ 8 ms pro Frame,
   - Chunk-Generierung 32³ ≤ 10 ms im Worker, Streaming ohne Ruckler,
   - 1-m-Voxel-Sichtradius ≥ 200 m, LOD-Ringe 2 m / 4 m / 8 m,
   - Draw Calls < 400, Arbeitsspeicher < 400 MB, Startzeit < 5 s.
4. **Prototyp-Radius auf 1–2 km senken** (Radius konfigurierbar halten, wie in Frontier). Begründung: 31 km Umfang werden zu Fuß nie relevant, kleinere Planeten sind dichter, schneller iterierbar und fühlen sich (Outer-Wilds-Effekt) besser an; die Krümmungsfehler bleiben unkritisch.
5. **Welt- und Save-Versionierung:** `worldgenVersion`, Delta-Format (RLE/Palette), Export/Import, `persist()`.
6. **MVP-Definition an die Phasen angleichen** (§8).
7. **ADRs festziehen:** TypeScript strict; keine Physik-Engine (eigene Voxel-Kollision + Arcade-Flug); Schiffs-Grid getrennt vom Planeten-Grid; Planeten statisch oder langsam bewegt; zwei Darstellungsstufen; Chunkgröße; AO ja/nein; Wasser als Sphäre.

## P1 – vor/während Phase 2–3

8. **Fortschritt & Anti-Softlock ausformulieren** (Upgrade-Tabelle, Blaupausen, Notfallmechaniken).
9. **Kapitel ergänzen:** UI/HUD, Audio, Steuerung/Keybinds (Muster aus Frontier übernehmen), Onboarding-Skript „erste 15 Minuten“, Quality-Presets, DE/EN-Strings.
10. **Risikoregister aus §11 machen:** Risiko / Wahrscheinlichkeit / Auswirkung / Frühwarnsignal / Mitigation / Experiment.
11. **Definition of Done pro Phase mit Zahlen**, z. B. Phase 1: „200 m @ 1 m Voxel, 60 fps bei 1080p, 0 Cracks an allen 12 Kanten, Block-Edits persistent, Screenshot-Regressionstest“.
12. **Dokumente aufteilen:** `vision.md`, `architecture.md`, `adr/`, `roadmap.md`, `spec/`. Das Konzept ist gut, aber Vision und Implementierungsdetails in einem 725-Zeilen-Dokument werden schnell unwartbar.
13. **Tests von Anfang an:** Vitest für reine Mathematik (Noise-Determinismus, Face-Adjazenz, Chunk-Meshing) und ein Debug-HUD (Chunk-Grenzen, LOD-Färbung, Seed-Panel).

## P2 – später

14. **Multiplayer-Vorbereitung kostet jetzt fast nichts**, wenn Edits als Deltas plus Seed plus deterministische Generierung gespeichert werden – als Prinzip notieren, nicht bauen.
15. **Optimierungen erst messen** (Greedy Meshing, Skirts, Instancing, Impostors), nicht vorab festschreiben.

---

# 7. Antworten auf die offenen Fragen aus §11

| Offene Frage | Empfehlung |
| --- | --- |
| Edits → Grob-LOD | Nicht synchronisieren; Basen als Kartenmarker. Höchstens ein „Edit-Flag pro Patch“ (Höhen-Override-Liste). |
| Quadtree ↔ Voxel-Chunks | Voxel-Blätter = Quadtree-Blätter auf Maximaltiefe; darüber Heightfield-Mesh. Impliziter Baum, zwei Stufen. |
| Auflösung ↔ Planetengröße | Blockgröße bleibt logisch 1 m; LOD über Blockgrößen 1/2/4/8 m, verankert am Maximaltiefe-Gitter. |
| Bewegliche Voxel-Schiffe | Eigenes Rigid-Grid, nie verschmelzen, Landepad-Snap, Kollision per Abtastung. |
| Weltzustand/Speicherung | Seed + `worldgenVersion` + sparse Delta-Chunks (RLE/Palette) + Export + `persist()`. |
| Wiederverwendung | Elmocraft → Gameplay, Save, UI; Frontier → Flug, Planetensphäre, Settings. Kern (Kugel-Voxel, LOD, Streaming, Floating Origin) neu entwickeln. |

---

# 8. Vorgeschlagene nächste Schritte

1. ADRs und Koordinaten-Spezifikation schreiben.
2. Spikes S1–S4 durchführen und gegen die Abbruchkriterien bewerten.
3. Performance-Budget, Definition of Done pro Phase und Risikoregister ergänzen.
4. MVP-Definition an die Phasen angleichen.
5. Fehlende Kapitel (UI, Audio, Onboarding, Anti-Softlock) ins Konzept aufnehmen.

**Leitgedanke bleibt:** Explore. Mine. Build. Fly. Repeat.
