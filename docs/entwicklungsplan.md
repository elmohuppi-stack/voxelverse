# VOXELVERSE – Entwicklungsplan (Checkliste)

**Prinzip:** Risiko zuerst – die riskanteste Technik wird **vor** Content bewiesen. Jede Phase endet in einem spielbaren, überprüfbaren Ergebnis. Architekturentscheidungen: [review.md](./review.md) (die KI implementiert, entscheidet aber nicht eigenmächtig über Architektur).
**Kontext:** [konzept.md](./konzept.md) · [spec/coordinates.md](./spec/coordinates.md) · [story-review.md](./story-review.md)

Regel: Eine Phase gilt erst als abgeschlossen, wenn **alle** DoD-Boxen abgehakt sind. Gates werden nicht übersprungen.

---

## Phase 0 – Fundament + Risiko-Spikes (POCs)

**Ziel:** Machbarkeit der Kernmechanik beweisen, bevor Features entstehen.

### Setup

- [x] Gemeinsames Vite-Projekt, TypeScript strict
- [x] Vitest eingerichtet, erste Tests laufen lokal (9 Tests grün; CI folgt)
- [x] Debug-HUD (FPS, Position/Face, Höhe über Grund, Seed/Radius; Chunk-Grenzen/LOD-Färbung folgen mit S2)
- [ ] Elmocraft/Frontier auf Wiederverwendbares geprüft (Ergebnis in [review.md](./review.md) §3)
- [ ] Hosting-Check: COOP/COEP möglich? → Entscheidung Transferable vs. SharedArrayBuffer (E11)
- [ ] [spec/coordinates.md](./spec/coordinates.md) als Arbeitsgrundlage reviewed

### Spikes (je 2–5 Tage, mit Abbruchkriterien)

**S1 – Koordinaten & Kamera** (zuerst, billigster)
- [x] Kugel 1 km als Heightfield (**ohne Voxel**) + Läufer mit radialer Gravitation
- [x] Bestanden: stabile Bewegung/Kamera, 60 fps, kein Jitter
- [ ] Bei Scheitern: Koordinatenmodell überarbeiten, bevor irgendetwas anderes gebaut wird

> Stand 2026-12-20: **S1 bestanden.** Browser-Check durch User: Position ändert sich beim Laufen (~52 m vom Spawn), Maus-Lock/yaw/pitch reagieren, HUD FPS 60, „am Boden“, kein Jitter und keine Ruckler berichtet; Sichtprüfung mit Landmarks (Felsen, Leuchtstange, Landepad). Headless: 13 Vitest-Tests grün (u. a. Bewegungs-, Sprung- und Nahtfreiheits-Tests), Typecheck + Build grün. Gefundener und behobener Bug: Ground-Snap-Toleranz bergab (Schweben/Springen blockiert).

**S2 – Cube-Sphere-Voxel** (Make-or-Break)
- [x] Voxel-Chunks auf allen 6 Würfelflächen, editierbar
- [x] Rotationstabellen für Kanten-/Ecken-Adjazenz + Vitest-Tests
- [ ] Bestanden: 0 Cracks an allen 12 Kanten + 8 Ecken, Edit bleibt erhalten
- [ ] Bei Scheitern: Chunkgröße/Radius reduzieren, LOD-Stufen vereinfachen; bei grundlegendem Scheitern Darstellungsmodell ändern – nicht das Projekt

> Stand 2026-12-20: Implementierung fertig (Voxel-Welt mit Edit-Overlay, Chunk-Streaming um den Spieler, Culled Meshing mit Warp auf die Kugel, Mining LMB / Bauen RMB, Reload-Persistenz via localStorage mit Seed + worldgenVersion). Headless: 22 Tests grün, u. a. Kanten-Involution, Warp-Identität an allen 12 Kanten + 8 Ecken, Save-Roundtrip; Typecheck + Build grün. Drei echte Bugs per Test gefunden und gefixt (Edge-Map ohne Kantenschritt; fixe/freie Achse je Face-Paar; Rückrichtung an Ecken). Browser-Check User: Mining/Building bestätigt (Edits 4→11→13, 60 fps, am Boden). Bekannte S2-Grenze: Voxel↔Heightfield-Patch-Naht als Treppenstufe/Karomuster sichtbar → Stitching in Phase 1. **Offen für Bestanden:** `http://localhost:5173/?edge=1` (Spawn 15 m vor Würfelkante) → über die Kante laufen (Face-Anzeige im HUD wechselt), keine Spalten/Risse an der Naht; LMB abbauen, RMB setzen, Seite neu laden → Edits noch da.

**S3 – Streaming**
- [ ] Worker generiert Chunks; Durchsatz gemessen
- [ ] Bestanden: 32³-Chunk ≤ 10 ms im Worker, 200 m Sichtradius ohne Ruckler
- [ ] Bei Scheitern: 16³-Chunks, Sichtradius 128 m (dokumentieren)

**S4 – Floating Origin**
- [ ] Orbit (30 km) → Landung mit Origin-Rebasing + kamera-relativen Matrizen
- [ ] Bestanden: kein sichtbares Jittern, Landepunkt reproduzierbar (≤ 1 Block Abweichung)
- [ ] Bei Scheitern: häufigeres Rebasing, Matrizen-Pipeline prüfen

### Gate Phase 0 → 1

- [ ] S1–S4 bestanden **oder** dokumentierter Fallback beschlossen (in [review.md](./review.md))
- [ ] [spec/coordinates.md](./spec/coordinates.md) von „Entwurf“ auf „festgeschrieben“ aktualisiert

## Phase 1 – Begehbarer, veränderbarer Voxel-Planet

- [ ] Cube-Sphere + Quadtree + Terrain aus S2 ausgebaut (impliziter Baum, Skirts)
- [ ] Naht Voxel-Patch ↔ Heightfield schließen (Skirts/Stitching; in S2 sichtbar als Treppenstufe/Karomuster an der Patch-Grenze)
- [ ] Radiale Gravitation, Spielerbewegung auf der Kugel
- [ ] Mining: Blöcke abbauen
- [ ] Building: Blöcke platzieren
- [ ] Edit-Overlay + lokale Speicherung (sparse Delta, `worldgenVersion`)

**DoD:**
- [ ] 200 m @ 1 m Voxel mit 60 fps @ 1080p
- [ ] 0 Cracks an allen Kanten
- [ ] Block-Edits überleben Reload
- [ ] Vitest-Tests für Adjazenz/Meshing/Save-Roundtrip grün

## Phase 2 – Nahtloser Weltraum-Übergang

- [ ] Heightfield-/Smooth-Darstellung aus derselben Sampling-Funktion
- [ ] Dynamischer LOD-Wechsel ohne Pops/Cracks
- [ ] Vorgefertigtes Schiff, Arcade-Flugsteuerung
- [ ] Landung und Start von der Oberfläche
- [ ] Atmosphäreneffekte (Himmel, Licht, Nebel)
- [ ] Streaming während des Anflugs: Generation-Horizont + Notbremse (Anflug verlangsamen statt ruckeln)
- [ ] Floating Origin aus S4 integriert

**DoD:**
- [ ] Orbit → Landung → Aussteigen → Start → Orbit ohne Szenenwechsel/Ladebildschirm
- [ ] Keine Ruckler im Anflug (Frame-Budget eingehalten)
- [ ] Veränderte Welt bleibt erhalten
- [ ] **Wichtigster technischer Meilenstein – im Browser gegengeprüft**

## Phase 3 – Spielbares MVP

- [ ] Inventar/Hotbar
- [ ] Werkzeuge + einfache Rezepte + Werkbank
- [ ] Ressourcenverteilung (planetentyp-abhängig)
- [ ] Kleine Basis bauen können
- [ ] Scanner mit technischem Signal
- [ ] Story-Minimum: 1 Wrack-POI, 3 Logs, 1 Blaupause ([story-review.md](./story-review.md) §5)
- [ ] Onboarding-Skript „erste 15 Minuten“
- [ ] Anti-Softlock: Notfall-Treibstoff, Unstuck, Bergung zur Basis, Schiff nie endgültig zerstörbar
- [ ] Speichern/Laden inkl. Export/Import, `persist()`
- [ ] Audio-Minimal-Set (Ambient, Triebwerk, Mining/Building, UI)
- [ ] Settings/Quality-Presets, Key-Rebinding, DE/EN-Strings

**DoD:**
- [ ] Ablauf aus [konzept.md](./konzept.md) §10 funktioniert vollständig und reproduzierbar
- [ ] Neuer Spieler versteht die ersten 15 Minuten ohne Erklärung
- [ ] Kein Softlock in den getesteten Szenarien (leerer Treibstoff, festgefahren, Schiff beschädigt)

## Phase 4 – Sonnensystem und Reisen

- [ ] 3 Planeten + 1 Mond, unterschiedliche Biome/Ressourcen
- [ ] Navigation/Zielauswahl + interplanetarer Flug
- [ ] Treibstoffsystem (inkl. Notfall-Rezept aus Eis/Wasser)
- [ ] Fortschrittstabelle ([konzept.md](./konzept.md) §7) ausbalanciert
- [ ] Weitere POI-Archetypen + Logs (Story-Akt 2)

**DoD:**
- [ ] Reise zu jedem Himmelskörper in 30–90 s möglich
- [ ] Jede Reise liefert neuen Rohstoff, neue Blaupause oder neues Log
- [ ] Kein Softlock bei leerem Treibstoff

## Phase 5 – Raumschiffbau

- [ ] Bewegliches Voxel-Grid, getrennt vom Planeten-Grid (nie verschmelzen)
- [ ] Schiffskomponenten: Cockpit, Reaktor, Triebwerke, Tanks, Fracht
- [ ] Energie/Masse/Schwerpunkt aus Komponenten berechnet
- [ ] Schiff speichern/laden
- [ ] Geborgene Expeditionsmodule erweitern das Schiff

**DoD:**
- [ ] Selbst gebautes Schiff fliegt, landet und wird korrekt gespeichert
- [ ] Komponentenwerte beeinflussen das Flugverhalten spürbar

## Phase 6 – Offen: Tiefe und Erweiterungen

Bewusst offen; nichts davon ist Voraussetzung für das Grundspiel. Reihenfolge nach Bedarf.

- [ ] Automatisierung/Produktionsketten
- [ ] Raumstationen, Asteroidenbergbau
- [ ] Höhlen/Ozeane, weitere Sonnensysteme
- [ ] Lebensformen, optionale Gefahren
- [ ] Maschinen-Netzwerk als Story-Endgame (Akt 3)
- [ ] Optionale Multiplayer-Funktion
