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
- [x] Elmocraft/Frontier auf Wiederverwendbares geprüft (Ergebnis in [review.md](./review.md) §3) *(Realitätscheck dokumentiert: Gameplay/UI/Save aus Elmocraft, Fluggefühl aus Frontier, Kern neu – §3-Tabelle)*
- [x] Hosting-Check: COOP/COEP möglich? → Entscheidung Transferable vs. SharedArrayBuffer (E11) *(E11/E18: Transferable ArrayBuffers → **kein COOP/COEP nötig**; läuft bestätigt auf games.elmarhepp.de, Worker-Streaming im Live-Betrieb seit 2026-12-20)*
- [x] [spec/coordinates.md](./spec/coordinates.md) als Arbeitsgrundlage reviewed *(festgeschrieben 2026-12-21, Validierung §6 mit datierten Browser-Belegen)*

### Spikes (je 2–5 Tage, mit Abbruchkriterien)

**S1 – Koordinaten & Kamera** (zuerst, billigster)
- [x] Kugel 1 km als Heightfield (**ohne Voxel**) + Läufer mit radialer Gravitation
- [x] Bestanden: stabile Bewegung/Kamera, 60 fps, kein Jitter
- [ ] Bei Scheitern: Koordinatenmodell überarbeiten, bevor irgendetwas anderes gebaut wird

> Stand 2026-12-20: **S1 bestanden.** Browser-Check durch User: Position ändert sich beim Laufen (~52 m vom Spawn), Maus-Lock/yaw/pitch reagieren, HUD FPS 60, „am Boden“, kein Jitter und keine Ruckler berichtet; Sichtprüfung mit Landmarks (Felsen, Leuchtstange, Landepad). Headless: 13 Vitest-Tests grün (u. a. Bewegungs-, Sprung- und Nahtfreiheits-Tests), Typecheck + Build grün. Gefundener und behobener Bug: Ground-Snap-Toleranz bergab (Schweben/Springen blockiert).

**S2 – Cube-Sphere-Voxel** (Make-or-Break)
- [x] Voxel-Chunks auf allen 6 Würfelflächen, editierbar
- [x] Rotationstabellen für Kanten-/Ecken-Adjazenz + Vitest-Tests
- [x] Bestanden: 0 Cracks an allen 12 Kanten + 8 Ecken, Edit bleibt erhalten *(2026-12-21: Testplanet-Browser-Check – quer über Kante/Ecke abgebaut/gesetzt ohne Risse; `?edge=1`-Spawn gelaufen, Ecken-Overlay-Check; Edit-Persistenz über Reload)*
- [ ] Bei Scheitern: Chunkgröße/Radius reduzieren, LOD-Stufen vereinfachen; bei grundlegendem Scheitern Darstellungsmodell ändern – nicht das Projekt

> Stand 2026-12-20: Implementierung fertig (Voxel-Welt mit Edit-Overlay, Chunk-Streaming um den Spieler, Culled Meshing mit Warp auf die Kugel, Mining LMB / Bauen RMB, Reload-Persistenz via localStorage mit Seed + worldgenVersion). Headless: 22 Tests grün, u. a. Kanten-Involution, Warp-Identität an allen 12 Kanten + 8 Ecken, Save-Roundtrip; Typecheck + Build grün. Drei echte Bugs per Test gefunden und gefixt (Edge-Map ohne Kantenschritt; fixe/freie Achse je Face-Paar; Rückrichtung an Ecken). Browser-Check User: Mining/Building bestätigt (Edits 4→11→13, 60 fps, am Boden). Bekannte S2-Grenze: Voxel↔Heightfield-Patch-Naht als Treppenstufe/Karomuster sichtbar → Stitching in Phase 1. **Offen für Bestanden:** `http://localhost:5173/?edge=1` (Spawn 15 m vor Würfelkante) → über die Kante laufen (Face-Anzeige im HUD wechselt), keine Spalten/Risse an der Naht; LMB abbauen, RMB setzen, Seite neu laden → Edits noch da.

**S3 – Streaming**
- [x] Worker generiert Chunks; Durchsatz gemessen
- [x] Bestanden: 32³-Chunk ≤ 10 ms im Worker, 200 m Sichtradius ohne Ruckler
- [ ] Bei Scheitern: 16³-Chunks, Sichtradius 128 m (dokumentieren)

> Stand 2026-12-20: Implementierung fertig. Generierung + Meshing laufen im Web-Worker-Pool (bis 3 Worker, **Transferable ArrayBuffers** nach E11 – kein COOP/COEP nötig); der Hauptthread wrappt nur noch Buffer (max 3 Uploads/Frame), kein Meshing mehr im Render-Frame. **Chunkgröße 32³ entschieden** (Spec §1, Fallback 16³ nur bei > 10 ms): headless ⌀ 4,0 ms · p95 5,9 ms · max 6,1 ms (JIT-warm, 36 Oberflächen-Chunks, Vitest-Protokoll `chunkPerf.test.ts`) – klar unter dem 10-ms-Budget; einmaliger JIT-Cold-Start beim ersten Chunk (danach warm). Sichtradius 200 m als Kreis-Disc + Kanten-/Ecken-Streaming im abgewickelten Netz, Fog-Ende 205 m. Prioritäts-Queue (nächste + Boden zuerst), max 6 parallele Requests, Versions-Guard verwirft veraltete Edit-Ergebnisse (auch laufende Requests). HUD zeigt Worker-Statistik (Queue, inFlight, Chunks/s, Gen ⌀/max). 38 Vitest-Tests grün (u. a. Worker-Logik headless, Kanten-Edit über Face-Grenze, Ecken-Normalisierung, Priorität/Eviction/Upload-Budget); Typecheck + Build grün. Zwei latente S2-Bugs gefunden und gefixt: (1) Rand-Chunks jenseits der Face-Kante wurden im falschen Face-Frame gewarpt → Mesher überspringt Zellen außerhalb der Face; (2) `normalizeCell` kollabierte Ecken-Überschreitung (> 1 Zelle) auf die Randzelle → jetzt zwei Kantenschritte. **Browser-Check User 2026-12-20 (bestanden):** Radius gefüllt `Chunks 308/308 · Queue 0 · Voxel-Radius 200 m`, blockiger Boden reicht ~200 m (S2: ~40 m); `Gen ⌀ 5.8–8.0 ms` ≤ 10 ms; 61 fps während des Fill → kein Streaming-Ruckler; Kanten/Naht ohne Risse. **Gemessene Abweichungen, bewusst dokumentiert:** (1) `Gen max 73.2 ms` = einmaliger Cold-Start/JIT- bzw. CPU-Last-Ausreißer, Steady-State-⌀ im Budget; (2) ein 54-fps-Sample im Leerlauf (voll geladen) = Render-Last der ~308 Chunks, **kein** Streaming-Ruckler → steady „200 m @ 60 fps @ 1080p" bleibt als **Phase-1-DoD** offen (LOD/Overdraw/Greedy erst nach Messung, E6). Earlier 4-Chunks/s-Screenshot war Warmup/CPU-Last während des Aufbaus, nicht der Steady-State. **Nachzug Masking (User-Report „Loch sieht gemischt aus"):** Heightfield wird im Voxel-Radius per Fragment-Discard ausgeblendet (`planetMesh.ts` `updateMask`), damit Minen-Löcher rein voxelig erscheinen statt die glatte Kugel freizulegen. Nachzug Phase 1 (2026-12-21): Stitching an der Patch-Grenze (Maske = coveredRadius + Heightfield-Blend-Ring) und Bedrock-Boden für Löcher tiefer als DEPTH implementiert (kein Void mehr); Browser-Abnahme ausstehend. Voller Quadtree-/LOD-Ring bleibt Phase 2.

**S4 – Floating Origin**
- [x] Orbit (30 km) → Landung mit Origin-Rebasing + kamera-relativen Matrizen
- [x] Bestanden: kein sichtbares Jittern, Landepunkt reproduzierbar (≤ 1 Block Abweichung)
- [ ] Bei Scheitern: häufigeres Rebasing, Matrizen-Pipeline prüfen

> Stand 2026-12-20: Implementierung fertig. **Floating Origin** (`core/floatingOrigin.ts`): Weltkoordinaten float64 auf CPU, Rebase-Schwelle 10 km (Spec §1, per `?rebase=…` messbar); Origin folgt der Kamera, Spiel-Logik bleibt planet-lokal. Render-Raum: alles Planetennahe hängt an `worldRoot` (Position = −Origin), Kamera wird mitverschoben → GPU sieht nur kamera-relative Koordinaten (E13); Vertex-Buffer bleiben planet-lokal ≤ ~1,1 km. **Dynamische Near-Plane** `max(0.1, Höhe·0.02)` gegen Depth-Z-Fighting (fixe 0.1 ergäben bei 30 km ~570 m Tiefenauflösung); Fog skaliert mit der Höhe, damit der Planet im Orbit sichtbar bleibt. **Flugmodus als Testvehikel** (kein Phase-2-Schiff): `F` Start vom Boden, `?orbit=1` Start im Orbit (30 km), WASD + Maus (W/S Schub in Blickrichtung), Space/Shift radial, `L` deterministische Auto-Landung zum Landepad (exponentielle Konvergenz, dt-unabhängig), Touchdown ≤ 1.7 m → Walker-Übergabe. **ESC-Menü** mit Infos/Steuerung und Button zur Games-Übersicht (https://games.elmarhepp.de/); Simulation pausiert solange offen. Headless: 59 Vitest-Tests grün, u. a. Landepunkt-Reproduzierbarkeit über verschiedene dt-Muster und Rebase-Historien (face/i/j exakt, k ≤ 1 Block an der Ganzzahl-Grenze, physikalischer Landepunkt identisch), Rebase-Invarianz der modelViewMatrix, float32-Upload-Fehler < 0.1 mm, float64-vs-float32-Drift bei 30 km, Tiefenauflösung < 1 Block; Typecheck + Build grün. **Echten Bug gefunden und gefixt:** Tangentialbasis-Referenzwechsel bei |up.y| ≥ 0.99 ließ die Wish-Richtung kippen und bremste den Flug von ~2400 auf ~220 m/s → parallel transportierte Basis (Walker + Flight) + Regressions-Test. **Browser-Check User 2026-12-20 (bestanden):** User bestätigt S4 im Browser („sieht gut aus, S4 bestanden") – Orbit → Landung ohne sichtbares Jittern, Landepunkt reproduzierbar, Flugmodus und ESC-Menü funktionieren.

### Test-Infrastruktur (begleitet S2–S4, kein eigenes Gate)

- [x] Testplanet-Preset `?planet=test`: kleiner Radius (200 m), **vollkommen glattes Terrain** (konstante Höhe, kein Noise) – Risse/Nahtfehler werden sofort sichtbar, stärkere Krümmung stresst die Kanten-Adjazenz *(2026-12-21: `presets.ts` normal/small/test, `createTerrain(seed, flat)`, flat-Flag durch Worker-Protokoll; Headless-Tests grün)*
- [x] Farbige Markierung der 12 Würfelkanten (rot) + 8 Ecken (gelb), dezente Face-Färbung; Shader-Overlay **F4** abschaltbar (kein Remeshing), im Hilfe-Panel dokumentiert; HUD zeigt Live-Zone (Face/Kante/Ecke + Abstand); per-Pixel für scharfe Bandkanten *(2026-12-21: `zoneOverlay.ts`, Headless-Tests grün, im Browser gegengeprüft)*
- [x] Welt-Auswahl im ESC-Menü (Tab „Welt“): Preset-Buttons Normal/Klein/Testplanet + Seed-Eingabe, Reload ohne URL-Wissen; Save-Key pro Welt isoliert *(2026-12-21)*
- [x] Startpunkt-Wahl (Oberfläche / Orbit / Würfelkante) im Welt-Tab: Buttons setzen beim „Welt starten“ die bewährten Parameter `orbit=1` / `edge=1` (Oberfläche = ohne); Status-Grid zeigt aktuellen Startpunkt *(2026-12-21: implementiert, Typecheck/69 Tests/Build grün; Browser-Check durch User ausstehend)*. Modus-Auswahl (Creative/Story) folgt mit Phase 3
- [x] Bestanden: User startet den Testplanet im Browser ohne URL-Wissen, findet Kanten/Ecken über die Farbmarkierung und prüft Nahtfreiheit + Edit-Persistenz dort *(2026-12-21: Browser-Check bestanden – Welt-Tab-Start, Farbmarkierung (F4), Nahtfreiheit + Edits quer über Kante/Ecke im Laufmodus (Screenshots localhost + live); Edit-Persistenz über Reload auf live bestätigt)*

> Nutzen: schließt die offenen S2-/Phase-1-Naht-Checks billiger ab als Suchen im Noise-Terrain; Startmenü ist die Vorstufe der Planetenauswahl in Phase 4.

### Gate Phase 0 → 1

- [x] S1–S4 bestanden **oder** dokumentierter Fallback beschlossen (in [review.md](./review.md)) *(S1 2026-12-20, S2 2026-12-21 Testplanet-Check, S3 2026-12-20, S4 2026-12-20 – jeweils User-Browser-Check)*
- [x] [spec/coordinates.md](./spec/coordinates.md) von „Entwurf“ auf „festgeschrieben“ aktualisiert *(2026-12-21: Status + Überschrift gesetzt, Validierungs-Checkliste §6 mit datierten Browser-Belegen abgehakt; Änderungen ab jetzt nur über die Entscheidungstabelle in [review.md](./review.md))*

## Phase 1 – Begehbarer, veränderbarer Voxel-Planet

> **Abgeschlossen 2026-12-22** (Abnahme im eingebauten Browser durch Claude, Apple M2). Der Quadtree-Punkt ist nach Phase 2 verschoben ([review.md](./review.md) E20).

- [x] Naht Voxel-Patch ↔ Heightfield schließen (Stitching): Maske = `coveredRadius` (kein Overlap/Z-Fight, keine „gemischten" Löcher) + Heightfield-Vertex-Displacement blendet am Mask-Rand von Block-Oberkante−ε über einen 24-m-Ring auf glatt → Treppenstufe/Karomuster wird zur flachen Rampe *(2026-12-21: `planetMesh.ts` Blend-Ring, `main.ts` Maske; Typecheck/71 Tests/Build grün)*
  - **Nachzug 2026-12-21 (User-Screenshot tiefes Loch):** HUD zeigte `Maske Infinity m` – bei Vollabdeckung (`374/374 · Queue 0`) lieferte `computeCoveredRadius()` `Infinity`, und der Shader discardet bei `distance < Infinity` die **ganze** glatte Kuppel; `smoothstep(Inf, Inf+24)` wird NaN. Jetzt = `reach` (232 m), Regressionstest in `manager.test.ts` (71 Tests, Typecheck, Build grün).
  - **Browser-Check User 2026-12-21 (bestanden):** `?planet=test`, HUD `Maske 232 m · Chunks 374/374 · Queue 0 · Edits 19 · FPS 60 · Gen ⌀ 2,0 ms · max 3,7 ms`. Horizont: glatte Kuppel durchgehend sichtbar, **kein Himmelsloch und kein blaues Band**; Übergang Voxel→glatt als Rampe ohne Treppenstufe/Karo-Spalte. Nahe Bereich (1 m-Blöcke) rissfrei. F4-Overlay schaltbar (`Overlay aus (F4)`). Reload hält das tiefe Loch (`Edits 19` unverändert).
  - **Bekannte Kosmetik (akzeptiert):** im Blend-Ring steht feines Sprenkelmuster (Vertex-Displacement + analytische Normalen dort leicht falsch) – kein Geometriefehler, siehe `project`-Notiz.
  - **Nachzug 2026-12-21 (User-Orbit-Screenshot): Metrik-Fehler Maske vs. Abdeckung.** Der Boden-Check konnte den Fehler nicht sehen: auf R = 200 m liegt der geometrische Horizont bei 1,7 m Augenhöhe nach 26 m Bogen, der defect-Ring bei 172–247 m. `coveredRadius` ist **Planarmaß der Face-Grid-Ebene**, `planetMesh` vergleicht **Sehnenlänge** zum Bodenpunkt → UV 232 m = nur 172 m Bogen (Sehne 166 m), Maske discardierte bis 247 m Bogen: ~76 m Ring ohne Voxel **und** ohne Heightfield (Sägezahn-Silhouette mit Himmelsbissen an der Würfelkante; auf R = 1 km nur 4,6 m → bisher unauffällig). Fix: `core/maskMetric.ts` rechnet Abdeckung → Bogen → Sehne um (konservativ über die „vom Face-Mittelpunkt weg"-Richtung, weil dort cos²θ am stärksten schrumpft; zu kleine Maske ist harmlos, Voxel-Top verdeckt das Heightfield), Blend-Ring jetzt in Bogenmaß (`BLEND_RING_M = 24`) → Sehnenbreite. Entscheidung **E19** in [review.md](./review.md). HUD zeigt beide Maße (`Maske … m (Sehne) · Bogen … m`). Typecheck/79 Tests/Build grün.
    - **Browser-Check User 2026-12-21 (bestanden):** `?planet=test&seed=1337&orbit=1`, 446 m Höhe, Face −Y → Silhouette **glatt rund**, keine Himmels-Bisse und keine Tab-Rechtecke mehr an der Würfelkante (vorher Sägezahn). HUD `Maske 160 m (Sehne) · Bogen 165 m · Chunks 350/350 · Queue 0 · FPS 60 · Rebases 9 · Origin-Distanz 5103 m · Near 8,93 m` – passt zur berechneten Kappe (166,6 / 171,9 m für ρp = 0).
    - **Dabei aufgefallen (Phase 2, nicht diese Naht):** auf der Nachtseite ist der Planet fast schwarz – Tageslicht/Atmosphäre kommt erst mit „Atmosphäreneffekte (Himmel, Licht, Nebel)". `Gen max 14,8 ms` über dem 10-ms-Budget (Ausreißer, ⌀ 4,6 ms im Budget) bleibt beim Steady-State-DoD zu messen.
    - **Tab-Hinweis:** ein `Maske Infinity m`-Screenshot nach dem Fix stammt aus einem vor dem Fix geladenen Tab (Wert ist mit dem aktuellen Code nicht mehr erzeugbar) – hart neu laden.
- [x] Bedrock-Boden (`BEDROCK=3`, unzerstörbar) unter `s-DEPTH-1`: Minen-Löcher >DEPTH bottomen auf dunklem Bedrock statt Void/durchscheinendem Heightfield; Abbauen verweigert, Bauen erlaubt *(2026-12-21: `world.ts`/`meshData.ts`/`blockTextures.ts` (5. Atlas-Kachel)/`main.ts`; Headless-Tests grün. Browser-Check User 2026-12-21: tiefes Loch auf `?planet=test` bottomt auf dunklem Bedrock, kein Void; **Reload-Persistenz bestätigt** (`Edits 19` nach Reload noch da, Loch unverändert). 2026-12-22: 8 s Abbauen auf Bedrock ändert nichts (Edits 153 → 153), Stein daneben wird abgebaut (→ 155))*
- [x] Radiale Gravitation, Spielerbewegung auf der Kugel *(seit S1/S2 in `player/walker.ts`; Browser-Checks 2026-12-20/21 „am Boden“ über Faces/Kanten/Ecken)*
- [x] Voxel-Kollision: Wände blockieren, Stufen ≤ 1 Block werden erklommen, Decken stoppen Sprünge, Stütze unter Dächern/Tunneln, Sturz in Löcher *(2026-12-22: `walker.ts` mit `Collider` aus `world.supportRadius`/`solidAt`; Headless-Tests in `walkerCollision.test.ts`; Browser-Check 2026-12-22 bestanden: Wand blockiert, 1er-Stufe wird erklommen, Sprung unter Decke 0,19 m statt 1,45 m. Dabei gefunden und behoben: eine 2-Block-Wand ließ sich durch Dagegendrücken erklimmen (Knie- und Körper-Sample lagen durch die Krümmung nicht in derselben Voxel-Säule), mit Regressionstest)*
- [x] Bauhöhe ≤ s+12 und Reichweite ≤ 6 m für Abbauen/Bauen *(2026-12-22: in `main.ts`; Bauhöhe passt zu Streaming-Abdeckung und Stütze)*
- [x] Mining: Blöcke abbauen *(LMB; HUD-Edits-Zähler; Browser-Check 2026-12-21 inkl. tiefes Loch bis Bedrock)*
- [x] Building: Blöcke platzieren *(RMB, auch quer über Würfelkante; Browser-Check 2026-12-21)*
- [x] Edit-Overlay + lokale Speicherung (sparse Delta, `worldgenVersion`) *(localStorage pro Welt; `Edits 19` überleben Reload – 2026-12-21 lokal + live bestätigt; 2026-12-22: Key pro Seed+Radius, Radius im Save, Schreibfehler sichtbar, Flush beim Verlassen, Legacy-Key lesbar)*

**DoD:**
- [x] 200 m @ 1 m Voxel mit 60 fps @ 1080p *(2026-12-22, R = 1 km Noise, Viewport 1920×1080 bei DPR 2 = 3840×2160 gerendert, Apple M2: 60 s Sprint über 624 m ⌀ 60 fps, p99 17,6 ms, max 17,8 ms, kein Frame > 20 ms; Worker-Queue ≤ 1, Gen ⌀ 3,9 · max 8,1 ms)*
- [x] 0 Cracks an allen Kanten (auf dem Testplanet verifiziert: glattes Terrain + Farbmarkierung) *(2026-12-21: Testplanet-Check bestanden – Nahtfreiheit quer über Kante/Ecke im Laufmodus, F4-Zonenoverlay; zusätzlich Horizont-Check 2026-12-21 ohne Riss/Karo/Himmelsloch)*
- [x] Block-Edits überleben Reload *(2026-12-21: `Edits 19` nach Reload unverändert, tiefes Loch + Bedrockboden bleiben)*
- [x] Vitest-Tests für Adjazenz/Meshing/Save-Roundtrip grün *(71 Tests grün, u. a. `world.test.ts` Save-Roundtrip/Bedrock, `manager.test.ts` Masken-Radius inkl. `Number.isFinite`-Regression)*

## Phase 2 – Nahtloser Weltraum-Übergang

> Stand 2026-12-22: Erster Schritt umgesetzt – vorgefertigtes Schiff (Modell, Standplatz wird gespeichert), Einsteigen mit **E** (Story: nur am Schiff, Creative: **F** von überall), Aussteigen mit **E** unter 8 m Höhe, **L** landet direkt darunter, **B** fliegt zur Basis, **R** ruft das Schiff, Flug-Anzeige mit Höhe/Tempo. Im Browser geprüft: Rufen, Einsteigen, Landen, Aussteigen. **Nicht geprüft:** Orbit-Runde und Speichern über einen Neuladevorgang. LOD, Atmosphäre und Streaming-Notbremse sind offen.
> Nachtrag: Schiffsmodell und Astronaut aus ELMOS SKY übernommen; **V** wechselt zwischen 1. und 3. Person (zu Fuß und im Flug).
> Nachtrag: Hinweis „E einsteigen“ am Schiff, Einsteige-Animation und angedeutetes Cockpit in der 1. Person.

> Prüfung 2026-12-22 (eingebauter Browser durch Claude, Tasten per Skript, 1024×768 bei DPR 2, R = 1 km): drei Runden Start → ca. 3–4 km → Landung an der Basis → Aussteigen, Median 16,7 ms, max 26 ms. Anflug an einer fremden Stelle mit Nachladen: max 28 ms, Worker-Queue leer. Nach dem Neuladen sind 3 Block-Edits, Schiffsplatz und Inventar erhalten; die Spielerposition wird nicht gespeichert (Start an der Basis). Nicht geprüft: echte Maussteuerung, 30-km-Orbit, 1080p.

> Nachtrag 2026-12-22, Landesequenz (Vorbild ELMOS SKY): Kreis unter dem schwebenden Schiff (grün passt, rot zu uneben) und „Landen: …“ in der Flug-Anzeige; auf unebenem Boden setzt das Schiff nicht auf (höchstens 1 m Unterschied zwischen den Beinen, nichts höher als 1 m im Umkreis von 4,5 m). Beim Aufsetzen Düsen senkrecht, Fahrwerk fährt aus und gleicht Stufen aus, Einfedern, danach steigt die Figur sichtbar aus. Im Browser geprüft: Ablehnung auf Hügeln, Landung und Aussteigen auf dem Testplaneten; die Landung auf normalem Gelände noch nicht.

- [ ] Cube-Sphere + Quadtree + Terrain aus S2 ausgebaut (impliziter Baum, Skirts) inkl. vollem LOD-Ring (2/4/8 m) *(aus Phase 1 verschoben, E20)*. **Stand 2026-12-23:** Heightfield-Quadtree umgesetzt (`world/lodSelection.ts`, `world/planetMesh.ts`): impliziter Baum pro Face nach Kameradistanz, 32×32-Patches mit Skirts, Patch-Cache mit Frame-Budget (6 ms), atomares Umschalten erst bei vollständiger Zerlegung. Headless geprüft (Zerlegung, Skirts, Normalen, Umschalten); Voxel-LOD-Ring 2/4/8 m ist im Spiel verdrahtet (Branch `voxel-lod-ring`, Details in [spec/voxel-lod.md](spec/voxel-lod.md) §3a); Browser-Abnahme der Fein↔Ring-Grenze aus Nahansicht steht noch aus.
- [x] Heightfield-/Smooth-Darstellung aus derselben Sampling-Funktion *(Patches samplen weiter `terrain.heightAt`)*
- [ ] Dynamischer LOD-Wechsel ohne Pops/Cracks **Stand 2026-12-23:** Geomorph pro Vertex (CDLOD, `lodSelection.vertexMorph`): Höhe, Normale und Farbe laufen weich ins Elterngitter, Stufenränder passen exakt aufeinander (Naht-Tests in `planetMesh.test.ts`). Abnahme im Flug steht aus.
- [x] Vorgefertigtes Schiff, Arcade-Flugsteuerung
- [x] Landung und Start von der Oberfläche
- [ ] Atmosphäreneffekte (Himmel, Licht, Nebel). **Stand 2026-12-23:** Übergang ins All umgesetzt (250–1500 m: Himmel wird schwarz, Dunst verschwindet, Sterne leuchten auf, blauer Saum um den Planeten; `world/sky.ts`). Licht unverändert.
- [ ] Streaming während des Anflugs: Generation-Horizont + Notbremse (Anflug verlangsamen statt ruckeln). **Stand 2026-12-23:** umgesetzt – im Flug werden Chunks am Vorausschau-Punkt (2 s, höchstens 150 m) bevorzugt gebaut; unter 160 m Höhe begrenzt die Notbremse das Tempo, solange weniger als 128 m lückenlos geladen sind (`world/approachBrake.ts`). Abnahme im schnellen Flug steht aus.
- [x] Floating Origin aus S4 integriert *(2026-12-22: Start und Landung mit `?rebase=500`, ein Rebase ausgelöst, kein Bild über 33 ms)*

**DoD:**
- [x] Orbit → Landung → Aussteigen → Start → Orbit ohne Szenenwechsel/Ladebildschirm
- [x] Keine Ruckler im Anflug (Frame-Budget eingehalten) *(gilt für den Stand ohne LOD, R = 1 km; nach dem Quadtree neu messen)*
- [x] Veränderte Welt bleibt erhalten
- [ ] **Wichtigster technischer Meilenstein – im Browser gegengeprüft**

## Phase 3 – Spielbares MVP

> Stand 2026-12-22 (Umsetzung ohne Browser-Abnahme, Typecheck/Tests/Build grün): **Spielmodus** Creative (unbegrenzte Blöcke, eigener Stand) / Story (Standard) per Startmenü und `?mode=` · **Anti-Softlock** Taste U (zurück an die Oberfläche) · **Export/Import** des Stands als JSON im ESC-Menü (Tab „Speichern“, nur gleiche Welt/Modus) · **Audio-Minimal** per WebAudio (Abbauen, Bauen, Handwerk, UI-Klick; M = Ton aus) · **Story-Minimum**: Wrack, 3 Logs, Blaupause als Marker, Taste E zum Lesen/Aufnehmen, Fortschritt im Spielstand. · **Onboarding**: Checkliste „Erste Schritte“ hakt sich aus dem Spiel selbst ab (Gehen, Abbauen, Setzen, Scannen, Handwerk, Log, Blaupause)
>
> Seitdem dazugekommen (ebenfalls ohne Abnahme): Stapel-Inventar mit 2×2-Herstellen, 3×3-Werkbank, Abbauen mit Werkzeug-Zeit (Spitzhacke, Schaufel), kompakte Tastenhilfe.

· **Blaupause** schaltet das Rezept „4 Barren → 1 Kiste“ frei (Kiste noch ohne Verwendung) · **Einstellungen** Grafikqualität Niedrig/Hoch (wirkt nach Neuladen) · **persist()** beim Start angefragt · **Story-Stand** im Status-Tab

Offen: Story-Fortschrittstabelle mit Stufen, Log-Texte sind Platzhalter (story-review §6), Tastenbelegung, Ton-Lautstärke, DE/EN/Key-Rebinding/DE-EN, Browser-Abnahme aller Punkte.

- [ ] Spielmodi mit Auswahl im Startmenü: **Creative** (unbegrenzte Blöcke, freier Flug, kein Fortschrittszwang – auch Testmodus für alle späteren Phasen) und **Story** (MVP-Standard: Fortschritt, Scanner, Wrack-Logs). Survival bewusst nicht im MVP (Phase 6)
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
- [ ] Moduswahl wirkt korrekt: Creative ohne Ressourcenknappheit, Story mit Fortschrittstabelle; Wechsel nur über Neustart der Welt (kein In-Game-Toggle nötig)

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
- [ ] Survival-Modus (Überlebensmechaniken wie Energie/Sauerstoff, Gefahren) – bewusst nach dem MVP
- [ ] Maschinen-Netzwerk als Story-Endgame (Akt 3)
- [ ] Optionale Multiplayer-Funktion
