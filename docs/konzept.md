# VOXELVERSE – Konzept

**Genre:** 3D Space Sandbox / Exploration / Building · **Plattform:** Browser (Desktop zuerst)
**Technik:** Three.js, TypeScript (strict), Vite · **Modus:** Singleplayer, Multiplayer später optional
**Verwandte Dokumente:** [Entscheidungen & Risiken](./review.md) · [Story](./story-review.md) · [Koordinaten-Spec](./spec/coordinates.md)

---

## 1. Vision und Kernidee

Voxelverse verbindet Minecraft (Mining, Crafting, Building) mit Weltraumerkundung (No Man's Sky, Astroneer, Subnautica) – bewusst vereinfacht auf Browser-Umfang.

**Die zentrale Spielidee:** Ein Universum, das du erkunden, verändern und nach deinen Vorstellungen gestalten kannst.

Der Spieler erkundet ein prozedural generiertes Sonnensystem, landet auf kugelförmigen Voxel-Planeten, baut Rohstoffe ab, craftet Werkzeuge und Technik, errichtet Basen und reist mit Raumschiffen zwischen den Himmelskörpern – **ohne Ladebildschirm zwischen Weltraum und Oberfläche**.

Der Erzählrahmen (verschollene Expedition, siehe [story-review.md](./story-review.md)) liefert das „Warum“, kein Skript.

## 2. Gameplay-Schleife

Erkunden → Ressourcen entdecken → abbauen → verarbeiten/craften → Werkzeuge, Ausrüstung und Schiff verbessern → Basis erweitern → neue Planeten erreichen → seltenere Ressourcen entdecken.

Beispiel: Seltenes Erz auf dem Wüstenplaneten → mit dem Schiff zur Basis transportieren → zu Legierung verarbeiten → besseren Antrieb bauen → weiter entfernten Planeten erreichen.

Erkundung wird über Fundorte, Blaupausen und seltene Biome belohnt (Subnautica-Muster): **Tech-Fortschritt ist Story-Fortschritt.**

## 3. Die fünf Grundpfeiler (Kurzfassung)

1. **Prozedurale Welten:** Seed-basierte Sonnensysteme; Planetentypen (erdähnlich, Wüste, Eis, vulkanisch, felsiger Mond, fremdartig) unterscheiden sich in Landschaft, Ressourcen und Atmosphäre – nicht nur in Texturen.
2. **Mining, Crafting, Building:** Blöcke abbauen/platzieren, Erze sammeln, Werkzeuge verbessern, Maschinen bauen. Materialkette: Erz → Barren → Platten → Komponenten → Schiffsteile. Crafting startet einfach (Werkbank), Spezialstationen kommen später.
3. **Raumschiffe:** Verbindendes Element und Fortschrittsträger. Start mit vorgefertigtem Schiff; Arcade-Steuerung mit vereinfachter Physik (Treibstoff, Landung, Start). Frei baubare Voxel-Schiffe erst in Phase 5.
4. **Basen:** Zunächst Versorgung, Lagerung, Crafting. Später Energie, Erzverarbeitung, Automatisierung, vernetzte Außenposten.
5. **Entdecken & Fortschritt:** Scanner findet Ressourcen, geologische Strukturen und technische Signale (POIs der Expedition). Verlassene Stationen, Wracks und Blaupausen geben der Erkundung ein konkretes „Dafür“.

## 4. Welt und Maßstab

### 4.1 Aufbau

- Ein Sonnensystem: ein Stern, zunächst **3 Planeten + 1 Mond** (erdähnlich, Wüste, Eis; felsiger Mond). Weitere Typen später.
- Jeder Himmelskörper: eigener Seed + Konfiguration, abgeleitet aus dem System-Seed.
- **Planeten sind im MVP statisch** (keine Umlaufbahnen/Rotation). Das vermeidet Zielverfolgung und Frame-Wechsel; gelandete Schiffe sind Kinder des Planeten-Frames. Bewegung frühestens später, langsam, mit Autopilot.
- Atmosphäre beeinflusst Himmel, Licht und Sichtweite; Weltraum ist nicht atembar. MVP: eine erdähnliche Atmosphäre. Wasser später als Sphäre bei Radius R₀ + Unterwasser-Nebel.

### 4.2 Planetendarstellung – zwei Stufen, eine Datenquelle

- Cube-Sphere (6 Würfelflächen → Kugel projiziert), Quadtree-LOD.
- **Zwei Darstellungsstufen** (Entscheidung, siehe [review.md](./review.md)): Heightfield-Mesh für die Ferne, Voxel-Chunks für die Nähe – beide gespeist aus **derselben Terrain-Sampling-Funktion** (3D-Noise auf dem Richtungsvektor der Einheitskugel, keine 2D-UVs pro Fläche → keine Nähte an den 12 Kanten).
- Der Quadtree wird **implizit** traversiert (top-down pro Frame), nie materialisiert. Voxel-Blätter = Quadtree-Blätter auf Maximaltiefe.
- LOD-Übergänge mit Skirts/Stitching gegen T-Junctions; Chunk-Grenzen über Würfelflächen hinweg mit vorberechneten Rotationstabellen (Details: [spec/coordinates.md](./spec/coordinates.md)).
- **Edits werden nicht ins Grob-LOD synchronisiert** (wie Minecraft-Fernchunks); Basen erscheinen als Kartenmarker.
- Chunks dürfen lokal als flach behandelt werden – der Krümmungsfehler ist bei diesem Maßstab vernachlässigbar (Tabelle unten).

### 4.3 Maßstab (Entscheidungen + Richtwerte)

| Kenngröße | Prototyp (1 km Radius) |
| --- | --- |
| Blockgröße | 1 m logisch; LOD über 1/2/4/8 m |
| Oberfläche / Umfang | ≈ 12,6 Mio. m² / ≈ 6,3 km |
| Pfeilhöhenfehler 1-m-Block / 32er-Chunk | ≈ 125 µm / ≈ 13 cm |
| Quadtree-Tiefe für 1-m-Blöcke | ≈ 11 |
| float32-Auflösung in Planet-Entfernung | ≈ 0,12 mm (unkritisch) |
| Orbit-Höhe | 10–30 km |
| Interplanetare Distanzen | 100–500 km (komprimiert) |
| Reisegeschwindigkeit / -zeit | bis ~5 km/s / 30–90 s, Autopilot optional |

**Prototyp-Radius: 1 km, konfigurierbar** (Radius-Neubau-Muster aus Frontier). 5 km bleiben als Option; die Architektur ist radius-unabhängig. Kleine Planeten sind dichter, schneller iterierbar und fühlen sich besser an (Outer-Wilds-Effekt). Reisezeiten werden in S4/Phase 4 gegen das Spielfühl validiert.

## 5. Technische Architektur

### 5.1 Komponenten

- **World Manager:** Sonnensystem, Himmelskörper, Koordinaten, Streaming, Weltzustand.
- **Planet System:** Cube-Sphere, Quadtree-LOD, Terrain, Biome, Ressourcen, Atmosphäre, Gravitation.
- **Voxel System:** Blockdefinitionen, Chunks, Meshing, Mining/Building, Edit-Overlay.
- **Space System:** Schiffe, Flugphysik, Navigation, Landung, Weltraumdarstellung.
- **Entity System:** Spieler, Schiffe, Gebäude, Maschinen, interaktive Objekte.
- **Gameplay System:** Inventar, Crafting, Scanner, Fortschritt.
- **Persistence:** Seeds + `worldgenVersion` + sparse Delta-Chunks, Gebäude, Schiffe, Inventar.

Voxel- und Space-Engine sind Bestandteile **einer** Welt, keine getrennten Spiele.

### 5.2 Rendering und Performance

- Three.js, Chunk-basiertes Rendering, Frustum Culling, dynamisches LOD, asynchrones Streaming.
- Web Worker für Terrain/Chunks; **Transferable ArrayBuffers** als Standard. SharedArrayBuffer nur, wenn der Host COOP/COEP-Header setzen kann (früh prüfen).
- **Floating Origin** + kamera-relative Model-View-Matrizen (Pflicht gegen GPU-Jitter in Orbit-Distanzen). Spezifikation: [spec/coordinates.md](./spec/coordinates.md).
- Greedy Meshing und Instancing: **optional, erst nach Messung** – Greedy Meshing verträgt sich schlecht mit per-Vertex-AO und verliert auf gekrümmten Chunks Wirkung.
- Voxel-Chunks nur dort erzeugen, wo sie benötigt werden; Generation-Horizont beim Anflug (Chunks ab bestimmter Höhe vorab erzeugen), festes Frame-Budget, Notbremse: Anflug verlangsamen statt ruckeln.

### 5.3 Physik und Schiffe

- **Keine Physik-Engine** (Entscheidung): eigene schlanke Kollision (AABB/Sweep) + radiale Gravitation zum Planetenmittelpunkt; Spieler-Ausrichtung an der Oberflächennormalen. Arcade-Flugsteuerung.
- **Schiff-Grid und Planeten-Grid verschmelzen nie.** Schiffe nutzen lokale XYZ-Koordinaten, zusammengefasste Geometrie (keine Einzelblock-Objekte), Remesh bei Änderungen. Landung per Snap auf Landepad/Abtastung der Oberfläche; keine allgemeine Voxel-vs-Voxel-Physik. Masse/Schwerpunkt aus Komponenten erst in Phase 5.

### 5.4 Performance-Budget (Zielwerte, mittlere Hardware)

| Kenngröße | Ziel |
| --- | --- |
| Framerate | 60 fps @ 1080p |
| Hauptthread | ≤ 8 ms pro Frame |
| Chunk-Generierung 32³ im Worker | ≤ 10 ms |
| Voxel-Sichtradius (1 m) | ≥ 200 m, LOD-Ringe 2/4/8 m |
| Draw Calls | < 400 |
| Arbeitsspeicher | < 400 MB |
| Startzeit | < 5 s |

Abweichungen werden gemessen und bewusst entschieden, nicht stillschweigend hingenommen.

### 5.5 Speicherung

- IndexedDB: Seed + **`worldgenVersion`** (ändert sich die Noise-Funktion, sind alte Stände inkompatibel – Versionierung ist Pflicht) + sparse Delta-Chunks (RLE/Palette) + Entities/Inventar.
- Spielerposition **relativ zum Planeten** speichern, nicht in Weltkoordinaten.
- Export/Import der Spielstände, Schema-Migration, `navigator.storage.persist()`.
- Delta + Seed + deterministische Generierung halten die Tür für Multiplayer offen (Prinzip, nicht bauen).

## 6. Querschnittsthemen

- **UI/HUD:** Inventar/Hotbar, Crafting-UI, Scanner-Anzeige, Karte mit Basen-Markern, Debug-HUD (Chunk-Grenzen, LOD-Färbung, Seed-Panel, FPS). Muster aus Elmocraft/Frontier übernehmen.
- **Audio:** Minimal-Set von Anfang an – Ambient (Weltraum/Atmosphäre), Triebwerk, Mining/Building, UI. Atmosphärenwechsel muss hörbar sein.
- **Steuerung:** Keybinds mit Rebinding (Frontier-Muster), Maus-Look, E Interaktion, Tab Inventar. Controller später.
- **Onboarding – die ersten 15 Minuten:** Erwachen im Orbit (zwei Log-Sätze) → Landung mit eingeblendeter Steuerung → aussteigen, erste Blöcke minen → Werkbank bauen → Wrack-Signal des Scanners → erste Blaupause. Keine Questmarker-Pflichten.
- **Einstellungen:** Quality-Presets (Frontier-Muster), Sichtweite, Auflösung; DE/EN-Strings von Anfang an (kostet fast nichts).
- **Anti-Softlock (Pflicht):** Treibstoff aus Eis/Wasser per Notfall-Rezept craftbar; Schiff nie endgültig zerstörbar (nur beschädigt/reparierbar); Unstuck-Befehl; Bergung zur Basis als Rückfall. Kein Tod durch Absturz im MVP.
- **Tests:** Vitest für reine Mathematik (Noise-Determinismus, Face-Adjazenz, Chunk-Meshing, Save-Roundtrip); jede wichtige Funktion wird im Browser überprüft. Screenshot-Regression für die Kernszene.

## 7. Fortschritt (Entwurf, konkret in Phase 3/4)

| Stufe | Werkzeug / Antrieb | Schlüsselressource | Reichweite |
| --- | --- | --- | --- |
| 1 | Basiswerkzeug, Basisantrieb | Stein, Eisen (Startplanet) | Startplanet + Mond |
| 2 | Eisenwerkzeug, verbesserter Antrieb | Kupfer/Eisen-Legierung | inneres System |
| 3 | Legierungswerkzeug, Fernantrieb | seltene Kristalle (Eis-/Wüstenplanet) | gesamtes System |

Blaupausen aus Fundstücken/Stationen schalten Stufen frei; der Scanner findet die Fundorte. Verbindet Erkundung, Crafting und Story zu einem Kreislauf.

## 8. Entwicklungsplan – Risiko zuerst

Die riskanteste Technik wird **vor** Content bewiesen. Jede Phase endet in einem spielbaren, überprüfbaren Ergebnis. Architekturentscheidungen werden als kurze ADRs in [review.md](./review.md) festgehalten; die KI implementiert, entscheidet aber nicht eigenmächtig über Architektur.

### Phase 0 – Fundament + Risiko-Spikes (POCs)

**Ziel:** Machbarkeit der Kernmechanik beweisen, bevor Features entstehen.

Setup: gemeinsames Vite-Projekt (TypeScript strict), Vitest, Debug-HUD; Elmocraft/Frontier auf Wiederverwendbares prüfen (siehe [review.md](./review.md)). Koordinaten-Spec ([spec/coordinates.md](./spec/coordinates.md)) als Arbeitsgrundlage.

Vier Spikes, je 2–5 Tage, mit Abbruchkriterien:

| Spike | Beweis | Bestanden, wenn | Fallback bei Scheitern |
| --- | --- | --- | --- |
| **S1 – Koordinaten & Kamera** | Kugel (1 km, Heightfield, **ohne Voxel**) + Läufer mit radialer Gravitation | stabile Bewegung/Kamera, 60 fps, kein Jitter | Koordinatenmodell überarbeiten, bevor irgendetwas anderes gebaut wird |
| **S2 – Cube-Sphere-Voxel** | Voxel-Chunks auf der Kugel, editierbar | 0 Cracks an allen 12 Kanten + 8 Ecken, Edit bleibt erhalten | Chunkgröße/Radius reduzieren, LOD-Stufen vereinfachen |
| **S3 – Streaming** | Worker-Durchsatz + Chunk-Streaming | 32³-Chunk ≤ 10 ms, 200 m Sichtradius ohne Ruckler | 16³-Chunks, Sichtradius 128 m |
| **S4 – Floating Origin** | Orbit (30 km) → Landung | kein sichtbares Jittern, Landepunkt reproduzierbar | häufigeres Origin-Rebasing, kamera-relative Matrizen prüfen |

**Gate:** Phase 1 beginnt erst, wenn S1–S4 bestanden sind oder ein dokumentierter Fallback beschlossen wurde. Scheitert S2 grundlegend, wird das Darstellungsmodell geändert – nicht das ganze Projekt.

### Phase 1 – Begehbarer, veränderbarer Voxel-Planet

Cube-Sphere + Quadtree + Terrain aus S2 ausbauen; radiale Gravitation, Spielerbewegung; **Mining und Building**; Edit-Overlay + lokale Speicherung (Delta, `worldgenVersion`).

**DoD:** 200 m @ 1 m Voxel mit 60 fps @ 1080p; 0 Cracks an allen Kanten; Block-Edits überleben Reload; Vitest-Tests für Adjazenz/Meshing grün.

### Phase 2 – Nahtloser Weltraum-Übergang

Smooth-/Heightfield-Darstellung aus derselben Sampling-Funktion; dynamischer LOD-Wechsel; vorgefertigtes Schiff, Arcade-Flug, Landung/Start; Atmosphäreneffekte; Streaming während des Anflugs (Generation-Horizont, Notbremse); Floating Origin aus S4 integrieren.

**DoD:** Orbit → Landung → Aussteigen → Start → Orbit ohne Szenenwechsel/Ladebildschirm, ohne Ruckler; veränderte Welt bleibt erhalten. **Wichtigster technischer Meilenstein.**

### Phase 3 – Spielbares MVP

Inventar/Hotbar, Werkzeuge, einfache Rezepte, Werkbank; kleine Basis; Ressourcenverteilung; Scanner mit technischem Signal; **Story-Minimum: 1 Wrack-POI, 3 Logs, 1 Blaupause**; Onboarding-Skript; Anti-Softlock; Speichern/Laden inkl. Export; Audio-Minimal-Set; Settings.

**DoD:** Der Ablauf aus §10 funktioniert vollständig und reproduzierbar; ein neuer Spieler versteht die ersten 15 Minuten ohne Erklärung.

### Phase 4 – Sonnensystem und Reisen

3 Planeten + 1 Mond mit unterschiedlichen Biomen/Ressourcen; Navigation/Zielauswahl, interplanetarer Flug, Treibstoffsystem; Fortschrittstabelle (§7) ausbalancieren; weitere POI-Archetypen und Logs (Story-Akt 2).

**DoD:** Reise zu jedem Himmelskörper in 30–90 s möglich; jede Reise liefert neuen Rohstoff, neue Blaupause oder neues Log; kein Softlock bei leerem Treibstoff.

### Phase 5 – Raumschiffbau

Bewegliches Voxel-Grid (getrennt vom Planeten-Grid), Schiffskomponenten (Cockpit, Reaktor, Triebwerke, Tanks, Fracht), Energie/Masse/Schwerpunkt, Schiff speichern/laden; geborgene Expeditionsmodule erweitern das Schiff.

**DoD:** Selbst gebautes Schiff fliegt, landet und wird korrekt gespeichert; Komponentenwerte beeinflussen Flugverhalten spürbar.

### Phase 6 – Offen: Tiefe und Erweiterungen

Automatisierung/Produktionsketten, Raumstationen, Asteroiden, Höhlen/Ozeane, weitere Sonnensysteme, Lebensformen, das Maschinen-Netzwerk als Story-Endgame (Akt 3), optionale Gefahren, optionale Multiplayer-Funktion. Bewusst offen; nichts davon ist Voraussetzung für das Grundspiel.

## 9. MVP – der erste spielbare Prototyp

**Enthalten:** 1 Stern + 1 kugelförmiger Planet (1 km) + einfache Atmosphäre · prozedurales Terrain · begehbare, modifizierbare Voxel-Oberfläche · vorgefertigtes Schiff · Flug Orbit ↔ Oberfläche ohne Ladebildschirm · Landung/Start · Mining/Building · einfaches Inventar + Werkbank + wenige Rezepte · kleine Basis · Scanner-Signal + 1 Wrack + 3 Logs + 1 Blaupause · Onboarding · Anti-Softlock · lokales Speichern/Laden.

**Nicht enthalten:** Multiplayer · Schiffskonstruktion · Produktionsketten · Gegner-KI · Questsystem/Cutscenes · mehrere Planeten · komplexe Überlebensmechaniken · vollständige Physiksimulation.

Das MVP muss nicht umfangreich sein – es muss den zentralen Kreislauf überzeugend demonstrieren.

## 10. Definition des Projekterfolgs

Der Spieler startet mit einem Raumschiff im Orbit eines prozedural generierten Planeten. Er fliegt zu, erkennt zunehmend Details und landet ohne Ladebildschirm. Er steigt aus, erkundet, baut Ressourcen ab und errichtet eine kleine Basis. Er kehrt zum Schiff zurück, startet und fliegt wieder in den Weltraum.

Der Planet ist kein statischer Hintergrund: Die veränderte Welt bleibt erhalten, er kann jederzeit zurückkehren und weiterbauen.

**Das ist Voxelverse in seiner kleinsten vollständigen Form.** Alle weiteren Systeme erweitern dieses Grundkonzept – sie lenken nicht davon ab.

**Leitgedanke: Explore. Mine. Build. Fly. Repeat.**
