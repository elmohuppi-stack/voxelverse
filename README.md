# VOXELVERSE

**Explore. Mine. Build. Fly. Repeat.**

Voxelverse ist ein prozedural generiertes 3D-Weltraum-Sandbox-Spiel für den Browser: kugelförmige, begehbare und veränderbare Voxel-Planeten, Mining/Crafting/Basen und Raumschiffreisen zwischen den Himmelskörpern – **ohne Ladebildschirm zwischen Weltraum und Oberfläche**.

## Kernideen

- **Ein Universum, das du erkunden, verändern und nach deinen Vorstellungen gestalten kannst.**
- **Kugelförmige Voxel-Planeten:** aus dem Orbit als Himmelskörper sichtbar, am Boden als Blöcke spielbar – eine gemeinsame Terrain-Datenquelle, zwei Darstellungsstufen.
- **Nahtloser Übergang:** Anflug, Landung, Aussteigen, Start – ohne Szenenwechsel.
- **Minecraft-Prinzip im Weltraum:** abbauen, craften, bauen; Fortschritt über Blaupausen aus Fundstücken (Tech-Fortschritt = Story-Fortschritt).
- **Raumschiffe als Zuhause und Fortschrittsträger:** erst vorgefertigt, später selbst gebaut.
- **Story als „Warum“, nicht als Skript:** die Spur einer verschollenen Expedition, erzählt über Wracks, Logs, Scanner und Blaupausen – auf jedem Seed.

## MVP

Start im Orbit eines prozeduralen Planeten (1 km Radius) → Landung ohne Ladebildschirm → Erkunden, Mining, kleine Basis → zurück ins All. Dazu: Inventar, Werkbank, 1 Wrack-POI mit 3 Logs und 1 Blaupause, Onboarding, Anti-Softlock, lokales Speichern. Die veränderte Welt bleibt erhalten.

**Nicht im MVP:** Multiplayer, Schiffskonstruktion, Produktionsketten, Gegner-KI, Questsystem, mehrere Planeten.

## Dokumente

| Dokument | Inhalt |
| --- | --- |
| [docs/konzept.md](docs/konzept.md) | Vision, Design, Architektur, Performance-Budget, MVP, Erfolgsdefinition |
| [docs/entwicklungsplan.md](docs/entwicklungsplan.md) | Phasen 0–6 als abhakbare Checkliste (Aufgaben + DoD + Gates) |
| [docs/review.md](docs/review.md) | Entscheidungslog (ADR-light), Risikoregister, Wiederverwendungs-Check |
| [docs/spec/coordinates.md](docs/spec/coordinates.md) | Koordinaten-/Welt-Spezifikation (Entwurf, wird in den Spikes validiert) |
| [docs/story-review.md](docs/story-review.md) | Gewählte Story-Prämisse, 3-Akt-Struktur, MVP-Umfang |
| [docs/story-ideas.md](docs/story-ideas.md) | Archiv: die drei ursprünglichen Story-Ideen |

## Lokal starten

```bash
npm install
npm run dev      # http://localhost:5173/  (Parameter: ?seed=…&radius=…&res=…&orbit=1&rebase=…)
npm test         # Vitest
npm run build    # Typecheck + Produktions-Build
```

## Status und nächster Schritt

Phase 0 ist abgeschlossen (Gate Phase 0 → 1 erfüllt). Phase 1 ist im Gange: Voxel-Kollision (Wände, Stufen ≤ 1 Block, Decken), Speichern pro Welt (Seed + Radius), Bauhöhe und Reichweite begrenzt, Worker mit Neustart bei Absturz. Offen: Browser-Check der 60 fps beim Laufen und der Abbau-Verweigerung auf Bedrock, Entscheidung zum Quadtree-Punkt. Fortschritt: [docs/entwicklungsplan.md](docs/entwicklungsplan.md).
