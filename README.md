# VOXELVERSE

**Explore. Mine. Build. Fly. Repeat.**

Voxelverse ist ein prozedural generiertes 3D-Weltraum-Sandbox-Spiel für den Browser. Der Spieler erkundet ein Sonnensystem aus kugelförmigen, begehbaren und veränderbaren Voxel-Planeten, baut Rohstoffe ab, craftet Werkzeuge und Technik, errichtet Basen und reist mit Raumschiffen zwischen den Himmelskörpern – ohne Ladebildschirm zwischen Weltraum und Planetenoberfläche.

## Kernideen

- **Ein Universum, das du erkunden, verändern und nach deinen Vorstellungen gestalten kannst.**
- **Kugelförmige Voxel-Planeten:** echte Kugeln mit begehbarer, modifizierbarer Oberfläche – aus dem Orbit als zusammenhängender Himmelskörper sichtbar, am Boden als Blöcke spielbar.
- **Nahtloser Übergang:** Vom Weltraum auf die Oberfläche fliegen, landen, aussteigen – ohne Szenenwechsel und ohne Ladebildschirm.
- **Minecraft-Prinzip im Weltraum:** Blöcke abbauen und platzieren, Erze sammeln, Werkzeuge und Maschinen craften, Basen und Außenposten bauen.
- **Raumschiffe als verbindendes Element:** erst ein vorgefertigtes Schiff, später selbst gebaute und modifizierte Schiffe.
- **Fortschritt durch Erkundung:** seltenere Ressourcen, bessere Werkzeuge und Antriebe, neue Planeten und Sonnensysteme.
- **Prozedurale, Seed-basierte Welten:** Jeder Himmelskörper erhält einen eindeutigen Seed und eine eigene Konfiguration.
- **Eigenständige, stilisierte Grafik:** klare Blockstrukturen, glaubwürdige Planeten, kein Fotorealismus.

## Die Geschichte

**Prämisse:** Du erwachst im Orbit eines unbekannten Planeten an Bord eines beschädigten Schiffs der verschollenen Expedition. Du musst landen, überleben, dein Schiff reparieren – und die Spur der Expedition aufnehmen, Planet für Planet.

Die Story liefert das „Warum“ fürs Sandboxen, kein Skript: Sie wird über Wracks, verlassene Stationen, Logs, den Scanner und Blaupausen erzählt – auf jedem Seed. Ursprüngliche Ideen: [docs/story-ideas.md](docs/story-ideas.md) · Bewertung und gewählte Prämisse: [docs/story-review.md](docs/story-review.md).

## Die Gameplay-Schleife

1. Einen Planeten oder Mond erkunden.
2. Interessante Ressourcen und Fundorte entdecken.
3. Rohstoffe abbauen und sammeln.
4. Materialien verarbeiten und Gegenstände craften.
5. Werkzeuge, Ausrüstung und Raumschiff verbessern.
6. Eine Basis errichten oder erweitern.
7. Neue Planeten und Sonnensysteme erreichen.
8. Seltenere Ressourcen und neue Möglichkeiten entdecken.
9. Den eigenen technologischen Fortschritt weiterentwickeln.

## Fünf Grundpfeiler

1. Prozedurale Welten und Planetenerkundung
2. Mining, Crafting und Building
3. Raumschiffe und Weltraumreisen
4. Basen und Infrastruktur
5. Entdecken und Fortschritt

## Technische Eckpfeiler

| Thema | Entscheidung |
| --- | --- |
| Renderer | Three.js |
| Sprache / Build | JavaScript/TypeScript, Vite |
| Planetengeometrie | Cube-Sphere mit Quadtree-LOD |
| Oberfläche | Modifizierbare Voxel, 1 m logische Blockgröße |
| Rendering | Chunk-basiert, Web Worker, dynamisches LOD, Floating Origin |
| Grafikstil | Stilisierte 3D-Voxel-Welt, eigenständige Gestaltung |
| Speicherung | IndexedDB, Seed-basiert, veränderte Chunks als Delta |
| Spielmodus | Singleplayer zuerst, Multiplayer als spätere Option |

## Erster Meilenstein

Der erste spielbare Prototyp (MVP) beginnt im Orbit eines prozedural generierten Planeten: Anflug, Landung ohne Ladebildschirm, Aussteigen, Erkunden, Rohstoffe abbauen, eine kleine Basis errichten, zurück zum Schiff, starten, in den Weltraum fliegen. Die veränderte Welt bleibt erhalten.

**Nicht im MVP:** Multiplayer, komplexer Raumschiffbau, große Produktionsketten, Gegner-KI, Quests, große Universen, komplexe Überlebensmechaniken.

## Leitprinzipien

- Spielbarkeit vor technischer Perfektion.
- Vertikale Entwicklung in kleinen, überprüfbaren Meilensteinen.
- Wiederverwendung der bestehenden Voxel- und Space-Projekte als Ausgangspunkt.
- Performance von Anfang an (LOD, Chunk-Streaming, Worker).
- Singleplayer zuerst, Multiplayer als spätere Erweiterung.
- KI-gestützte Entwicklung, jede Funktion wird im Browser überprüft.

## Dokumente

| Dokument | Inhalt |
| --- | --- |
| [docs/konzept.md](docs/konzept.md) | Vision, Game Design, Architektur, Entwicklungsplan, MVP |
| [docs/story-ideas.md](docs/story-ideas.md) | Die drei ursprünglichen Story-Ideen |
| [docs/story-review.md](docs/story-review.md) | Story-Review: Bewertung der Ideen, gewählte Prämisse, 3-Akt-Struktur, MVP-Umfang |
| [docs/review.md](docs/review.md) | Review des Konzepts: Stärken, Risiken, Empfehlungen |

**Status:** Konzeptphase – als Nächstes wird die technische Machbarkeit der Kernmechanik (Voxel auf der Kugel mit LOD und nahtlosem Übergang) überprüft.
