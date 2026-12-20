# VOXELVERSE

## Vision, Game Design & Entwicklungsplan

**Projekt:** Voxelverse  
**Genre:** 3D Space Sandbox / Exploration / Survival / Building  
**Plattform:** Browser (Desktop zuerst)  
**Technologie:** Three.js, JavaScript/TypeScript, Vite  
**Spielmodus:** Singleplayer, optionale spätere Multiplayer-Erweiterung  
**Grafikstil:** Stylisierte 3D-Voxel-Welt, Minecraft-inspiriert, mit eigenständiger visueller Gestaltung  
**Erzählrahmen:** Verschollene Expedition (siehe [story-ideas.md](./story-ideas.md) und [story-review.md](./story-review.md))  
**Review des Konzepts:** [review.md](./review.md)

---

# 1. Vision und Spielidee

Voxelverse ist ein prozedural generiertes Weltraum-Sandbox-Spiel, das die kreativen Möglichkeiten und Spielmechaniken von Minecraft mit der Weltraumerkundung, dem Raumschiffflug und der planetaren Vielfalt eines Space-Exploration-Spiels verbindet.

Der Spieler erkundet ein prozedural generiertes Sonnensystem mit unterschiedlichen Planeten, Monden und später Raumstationen. Er kann auf Planeten landen, die Landschaft erkunden, Ressourcen abbauen, Materialien sammeln, Gegenstände craften und eigene Gebäude und Basen errichten.

Mit selbst gebauten oder modifizierten Raumschiffen reist er zwischen den Himmelskörpern, entdeckt neue Ressourcen und erschließt immer größere Teile des Universums.

Die Welt ist vollständig dreidimensional und teilweise aus einzelnen Blöcken aufgebaut. Planeten sind echte Kugeln mit einer begehbaren, modifizierbaren Oberfläche. Sie können aus dem Weltraum betrachtet, angeflogen und ohne Ladebildschirm betreten werden.

**Die zentrale Spielidee:**

Ein Universum, das du erkunden, verändern und nach deinen Vorstellungen gestalten kannst.

Voxelverse soll die Stärken verschiedener Spielkonzepte vereinen:

- Minecraft: Mining, Crafting, Building, Ressourcen, Erkundung und kreative Freiheit.
- No Man's Sky: Prozedurale Planeten, Sonnensysteme, Weltraumreisen und Entdeckungen.
- Space Engineers: Raumschiffbau, technische Komponenten und funktionierende Konstruktionen.
- Astroneer: Ressourcen, zugängliche Erkundung und spielerischer Fortschritt.
- Subnautica: Entdeckungsgefühl, interessante Biome und schrittweise Erschließung einer unbekannten Welt.

Die Spielmechaniken sollen dabei bewusst vereinfacht und auf einen überschaubaren Browser-Spielumfang angepasst werden.

# 2. Die fünf Grundpfeiler des Spiels

## 2.1 Prozedurale Welten und Planetenerkundung

Jedes Sonnensystem wird prozedural generiert. Planeten unterscheiden sich durch:

- Größe und Gravitation.
- Landschaft und Topografie.
- Biome und Klimazonen.
- Atmosphäre und Himmel.
- Ressourcen und Rohstoffe.
- Vegetation und Lebensformen.
- Besondere geografische oder geologische Merkmale.

Mögliche Planetentypen:

- Erdähnliche Planeten mit Wäldern, Wiesen, Bergen und Ozeanen.
- Wüstenplaneten mit Sanddünen und Felsformationen.
- Eisplaneten mit Gletschern und gefrorenen Seen.
- Vulkanische Planeten mit Lava und vulkanischen Gebieten.
- Felsige, atmosphärenlose Monde.
- Fremdartige Planeten mit ungewöhnlichen Farben, Pflanzen und Landschaften.

Die Planeten sollen nicht nur unterschiedliche Texturen besitzen. Ihre Landschaften, Ressourcen und später auch ihre Spielmechaniken sollen sich unterscheiden.

## 2.2 Mining, Crafting und Building

Das Minecraft-Prinzip bildet einen wesentlichen Bestandteil des Spiels.

Der Spieler kann:

- Blöcke abbauen und platzieren.
- Erze und andere Rohstoffe sammeln.
- Werkzeuge herstellen und verbessern.
- Materialien verarbeiten.
- Maschinen und technische Einrichtungen herstellen.
- Gebäude und Außenposten errichten.
- Eigene Konstruktionen gestalten.

Es gibt unterschiedliche Materialklassen:

- Natürliche Materialien: Erde, Stein, Sand, Eis.
- Erze: Eisen, Kupfer, Aluminium, seltene Metalle.
- Verarbeitete Materialien: Metallplatten, Legierungen, Glas.
- Technische Komponenten: Kabel, Elektronik, Energiezellen.
- Spezielle Ressourcen: Kristalle, seltene Mineralien und außerirdische Materialien.

Crafting soll zunächst einfach und übersichtlich sein. Später kann ein mehrstufiges Produktionssystem entstehen.

Beispiel:

Eisenerz → Eisenbarren → Metallplatten → Maschinenbauteile → Raumschiffkomponenten.

## 2.3 Raumschiffe und Weltraumreisen

Raumschiffe sind das verbindende Element zwischen den Planeten.

Der Spieler startet mit einem einfachen Raumschiff und kann dieses im Laufe des Spiels verbessern.

Grundlegende Funktionen:

- Steuerung und Navigation.
- Antrieb und Treibstoff.
- Energieversorgung.
- Landung und Start.
- Transport von Ressourcen.
- Inventar und Lagerraum.

Später sollen Raumschiffe aus einzelnen Blöcken und technischen Modulen zusammengesetzt werden können.

Mögliche Schiffskomponenten:

- Cockpit und Steuerung.
- Reaktor und Energieversorgung.
- Triebwerke.
- Treibstofftanks.
- Frachträume.
- Scanner und Sensoren.
- Lebenserhaltung.
- Schilde und defensive Systeme.

Ein wichtiges Ziel ist, dass der Spieler nicht nur fertige Raumschiffe benutzt, sondern irgendwann eigene Schiffe konstruieren kann.

Der Raumschiffbau soll jedoch schrittweise entwickelt werden. Im ersten spielbaren Prototyp genügt ein vorgefertigtes Schiff.

## 2.4 Basen und Infrastruktur

Der Spieler soll auf Planeten eigene Außenposten errichten können.

Mögliche Einrichtungen:

- Wohnmodule.
- Lager und Container.
- Werkbänke und Crafting-Stationen.
- Energieversorgung.
- Solarpaneele und Generatoren.
- Erzverarbeitung.
- Automatische Förderanlagen.
- Landeflächen für Raumschiffe.

Basen sollen zunächst hauptsächlich der Versorgung, Lagerung und Produktion dienen.

Später können automatisierte Produktionsketten und mehrere miteinander verbundene Außenposten hinzukommen.

## 2.5 Entdecken und Fortschritt

Das Spiel soll nicht nur aus Ressourcenabbau bestehen. Die Erkundung des Universums soll einen eigenen Anreiz bieten.

Mögliche Entdeckungen:

- Neue Rohstoffe.
- Unbekannte Pflanzen und Lebensformen.
- Besondere Landschaften.
- Verlassene Forschungsstationen.
- Alte Raumstationen und Wracks.
- Seltene technische Komponenten.
- Ungewöhnliche geologische Formationen.
- Verborgene Orte und kleine Geschichten.

Ein Scanner kann die Umgebung analysieren und interessante Fundstellen markieren.

Der Fortschritt entsteht durch die Kombination von Erkundung, Ressourcen, Crafting und technischen Verbesserungen.

Der Erzählrahmen – die Spur einer verschollenen Expedition – ist in [story-review.md](./story-review.md) beschrieben; die ursprünglichen Ideen stehen in [story-ideas.md](./story-ideas.md).

# 3. Die zentrale Gameplay-Schleife

Das Spiel basiert auf einem kontinuierlichen Kreislauf:

1. Einen Planeten oder Mond erkunden.
2. Interessante Ressourcen und Fundorte entdecken.
3. Rohstoffe abbauen und sammeln.
4. Materialien verarbeiten und Gegenstände craften.
5. Werkzeuge, Ausrüstung und Raumschiff verbessern.
6. Eine Basis errichten oder erweitern.
7. Neue Planeten und Sonnensysteme erreichen.
8. Seltenere Ressourcen und neue Möglichkeiten entdecken.
9. Den eigenen technologischen Fortschritt weiterentwickeln.

Die einzelnen Mechaniken sollen sich gegenseitig sinnvoll ergänzen.

Beispiel:

Auf einem Wüstenplaneten findet der Spieler ein seltenes Erz. Er baut es ab und transportiert es mit seinem Raumschiff zu seiner Basis. Dort verarbeitet er das Erz zu einer Legierung, aus der er einen verbesserten Antrieb herstellt. Mit diesem Antrieb kann er anschließend einen weiter entfernten Planeten erreichen.

Das ist der grundlegende Fortschrittsgedanke von Voxelverse.

# 4. Weltaufbau und Universum

## 4.1 Sonnensysteme

Die Spielwelt besteht aus prozedural generierten Sonnensystemen.

Ein Sonnensystem enthält:

- Einen oder mehrere Sterne.
- Unterschiedliche Planeten.
- Monde.
- Später Asteroiden und Raumstationen.

Jeder Himmelskörper erhält einen eindeutigen Seed und eine eigene Konfiguration.

Die Positionen der Planeten und ihre grundlegenden Eigenschaften werden aus dem Seed abgeleitet.

Für den Anfang genügt ein kleines Sonnensystem mit einem Stern und drei unterschiedlichen Planeten.

## 4.2 Planeten

Planeten sind kugelförmig und besitzen eine vollständig dreidimensionale Oberfläche.

Die Geometrie basiert auf einer Cube-Sphere-Struktur mit sechs Würfelflächen, die auf eine Kugel projiziert werden.

Die Oberfläche wird durch ein hierarchisches Patch-System (Quadtree) unterteilt.

Die Darstellung erfolgt abhängig von der Entfernung:

- Große Entfernung: vereinfachte Smooth-Sphere.
- Anflug: zunehmend detaillierte Terrain-Meshes.
- Oberfläche: Voxel-Chunks.
- Nahbereich: vollständig modifizierbare Blöcke.

Die Smooth-Darstellung und die Voxel-Darstellung müssen auf denselben Terrain-Daten basieren.

Es gibt keine starre Grenze, an der zwischen zwei unabhängigen Planetensystemen gewechselt wird. Das Level of Detail wird dynamisch anhand der Kameradistanz und der benötigten Darstellungsqualität gesteuert.

## 4.3 Planetengröße und Maßstab

Für den ersten technischen Prototyp wird ein Planet mit einem Radius von ungefähr 5 km verwendet.

Die Blockgröße beträgt zunächst 1 m als logische Einheit.

Die tatsächliche Terrain-Auflösung kann abhängig von der Entfernung und der benötigten Detailstufe variieren.

Später können größere Planeten realisiert werden, ohne das grundlegende System neu entwickeln zu müssen.

## 4.4 Atmosphäre und Umgebung

Atmosphäre ist Bestandteil des Planetensystems.

- Der Weltraum ist grundsätzlich nicht atembar.
- Planeten können eine Atmosphäre besitzen oder atmosphärenlos sein.
- Atmosphären beeinflussen Himmel, Beleuchtung und Sichtweite.
- Einige Planeten besitzen eine erdähnliche, atembare Atmosphäre.
- Andere Planeten können dünne, giftige oder ungewöhnliche Atmosphären besitzen.

Für den ersten Prototyp genügt eine erdähnliche Atmosphäre.

Später können Atmosphären auch Einfluss auf die Flugsteuerung und den Eintritt in die Atmosphäre haben.

# 5. Spielmechaniken im Detail

## 5.1 Spieler und Bewegung

Der Spieler kann:

- Laufen und springen.
- Sich auf kugelförmigen Oberflächen bewegen.
- Ressourcen abbauen.
- Gegenstände benutzen.
- Gebäude errichten.
- Raumschiffe betreten und verlassen.

Die Gravitation orientiert sich am Mittelpunkt des jeweiligen Planeten.

Die lokale Ausrichtung des Spielers wird entsprechend der Oberflächennormalen angepasst.

Für den Anfang genügt eine einfache physikalische Simulation mit radialer Gravitation.

## 5.2 Mining und Ressourcen

Blöcke können abgebaut und platziert werden.

Die Ressourcenvorkommen werden prozedural generiert und sind abhängig vom Planetentyp.

Unterschiedliche Werkzeuge können unterschiedliche Materialien abbauen.

Die Ressourcenverteilung soll einen Grund liefern, mehrere Planeten zu erkunden.

## 5.3 Crafting und Technologie

Das Crafting beginnt mit einer einfachen Werkbank.

Später kommen spezialisierte Stationen hinzu:

- Materialverarbeitung.
- Elektronikproduktion.
- Maschinenbau.
- Schiffswerft.
- Energieproduktion.

Technologische Verbesserungen werden über gefundene Ressourcen und herstellbare Komponenten ermöglicht.

## 5.4 Raumschiffe

Das erste Raumschiff ist ein vorgefertigtes, einfaches Transport- und Erkundungsschiff.

Die Steuerung ist arcade-orientiert und wird durch eine vereinfachte Physik ergänzt.

Wichtige Funktionen:

- Beschleunigen und Bremsen.
- Drehen und Steuern.
- Landen und Starten.
- Planetare Gravitation.
- Treibstoffverbrauch.
- Übergang zwischen Atmosphäre und Weltraum.

Später kommen frei konstruierbare Schiffe mit beweglichen Voxel-Strukturen hinzu.

## 5.5 Basen und Maschinen

Basen bestehen aus platzierbaren Blöcken und später funktionalen Modulen.

Zunächst liegt der Schwerpunkt auf Gebäuden und Lagerung.

Im weiteren Verlauf können Maschinen Ressourcen verarbeiten und Produktionsketten automatisieren.

## 5.6 Scanner und Entdeckungen

Ein Scanner ermöglicht die Analyse der Umgebung.

Er kann beispielsweise anzeigen:

- Ressourcen in der Umgebung.
- Interessante geologische Strukturen.
- Unbekannte Pflanzen.
- Besondere Fundorte.
- Technische Signale.

Damit erhält die Erkundung eine zusätzliche Spielmechanik, ohne sofort komplexe Quest- und Missionssysteme zu benötigen.

# 6. Technische Architektur

## 6.1 Grundprinzip

Voxelverse verwendet eine gemeinsame Weltarchitektur mit unterschiedlichen Darstellungs- und Simulationssystemen.

Die Voxel-Engine und die Space-Engine sind keine getrennten Spiele, sondern unterschiedliche Bestandteile einer gemeinsamen Welt.

Die bestehenden Projekte sollen als Ausgangspunkt dienen:

- games.elmarhepp.de/games/voxel/
- games.elmarhepp.de/games/elmos-sky/

Vorhandene Systeme sollen analysiert und sinnvoll wiederverwendet werden. Es ist nicht das Ziel, beide Codebasen blind zusammenzukopieren.

## 6.2 Architekturkomponenten

**World Manager**

- Verwaltung des Sonnensystems.
- Planeten und Himmelskörper.
- Koordinatensystem.
- Weltzustand.
- Streaming und Sichtbarkeit.

**Planet System**

- Cube-Sphere.
- Quadtree-LOD.
- Terrain-Generierung.
- Biome und Ressourcen.
- Atmosphäre und Gravitation.

**Voxel System**

- Blockdefinitionen.
- Chunk-Verwaltung.
- Mesh-Generierung.
- Mining und Building.
- Terrain-Modifikationen.

**Space System**

- Raumschiffe.
- Flugphysik.
- Navigation.
- Orbit und Landung.
- Weltraumdarstellung.

**Entity System**

- Spieler.
- Raumschiffe.
- Gebäude.
- Maschinen.
- Interaktive Objekte.

**Gameplay System**

- Inventar.
- Crafting.
- Ressourcen.
- Scanner.
- Spielfortschritt.

**Persistence System**

- Spielstände.
- Planetenseeds.
- Veränderte Chunks.
- Gebäude und Schiffe.
- Spielerinventar.

## 6.3 Rendering und Performance

Technische Grundsätze:

- Three.js als gemeinsamer Renderer.
- Chunk-basiertes Rendering.
- Greedy Meshing zur Reduzierung der Geometrie.
- Instanced Rendering für wiederkehrende Objekte.
- Web Worker für Terrain- und Chunk-Generierung.
- Dynamisches LOD.
- Frustum Culling.
- Asynchrones Chunk-Streaming.
- Floating Origin für große Distanzen.

Voxel-Chunks werden nur dort erzeugt, wo sie benötigt werden.

Die Planetengeometrie darf nicht vollständig aus hochauflösenden Einzelblöcken bestehen.

## 6.4 Bewegliche Voxel-Strukturen

Planetenterrain und Raumschiffe verwenden dieselben grundlegenden Blockdefinitionen, aber unterschiedliche Koordinaten- und Simulationssysteme.

Planeten verwenden gekrümmte Oberflächenkoordinaten.

Raumschiffe verwenden lokale dreidimensionale XYZ-Koordinaten.

Raumschiffe werden aus zusammengefassten Geometrien gerendert. Einzelne Blöcke werden nicht als separate Three.js-Objekte verwaltet.

Bei Veränderungen wird die betroffene Geometrie neu aufgebaut.

Später können Masse, Schwerpunkt, Energieverbrauch und Antriebsleistung aus den eingebauten Komponenten berechnet werden.

## 6.5 Technologien

- Three.js: 3D-Rendering.
- JavaScript/TypeScript: Spiellogik.
- Vite: Entwicklungsumgebung und Build.
- Simplex-Noise oder vergleichbare Noise-Verfahren: Terrain.
- IndexedDB: lokale Spielstände.
- Web Worker: Hintergrundberechnungen.
- GLTF/GLB: optionale externe Modelle und Assets.

Bestehende Abhängigkeiten und Bibliotheken der beiden Ausgangsprojekte werden zunächst geprüft, bevor neue technische Entscheidungen getroffen werden.

# 7. Entwicklungsplan und Meilensteine

Die Entwicklung erfolgt in aufeinander aufbauenden, spielbaren Abschnitten.

## Phase 0 – Projektintegration

**Ziel:** Eine gemeinsame technische Grundlage schaffen.

Aufgaben:

- Beide bestehenden Projekte analysieren.
- Wiederverwendbare Komponenten identifizieren.
- Gemeinsames Vite-Projekt aufsetzen.
- Three.js-Version und Abhängigkeiten vereinheitlichen.
- Koordinaten- und Entity-System definieren.
- Erste gemeinsame Szene erstellen.

Ergebnis: Voxel- und Space-System können in derselben Anwendung betrieben werden.

## Phase 1 – Kugelförmiger Voxel-Planet

**Ziel:** Einen vollständig begehbaren und modifizierbaren Planeten erstellen.

Aufgaben:

- Cube-Sphere implementieren.
- Quadtree-Patches aufbauen.
- Prozedurales Terrain generieren.
- Voxel-Chunks auf der gekrümmten Oberfläche erzeugen.
- Chunk-Grenzen und Würfelflächen verbinden.
- Terrain-LOD entwickeln.
- Radiale Gravitation implementieren.
- Spielerbewegung auf der Kugel ermöglichen.

Ergebnis: Der Spieler kann auf einem prozedural generierten, kugelförmigen Voxel-Planeten laufen und die Landschaft betrachten.

## Phase 2 – Weltraum und nahtloser Übergang

**Ziel:** Vom Weltraum auf die Planetenoberfläche fliegen können.

Aufgaben:

- Smooth-Planetendarstellung.
- Gemeinsame Terrain-Daten für Smooth-Mesh und Voxel-System.
- Dynamischer LOD-Wechsel.
- Integration der Space-Engine.
- Raumschiffsteuerung.
- Atmosphäreneffekte.
- Gravitation und Landung.
- Start von der Oberfläche.
- Streaming während des Anflugs.

Ergebnis: Ein durchgehender Übergang zwischen Weltraum und Planetenoberfläche ohne Szenenwechsel oder Ladebildschirm.

Dies ist der wichtigste technische Meilenstein des Projekts.

## Phase 3 – Mining, Building und Crafting

**Ziel:** Aus der technischen Demo ein erstes richtiges Spiel machen.

Aufgaben:

- Blöcke abbauen.
- Blöcke platzieren.
- Ressourcenverteilung.
- Werkzeuge und Inventar.
- Einfache Crafting-Rezepte.
- Werkbank.
- Kleine Gebäude und Außenposten.
- Lokale Speicherung veränderter Chunks.

Ergebnis: Der Spieler kann einen Planeten erkunden, Rohstoffe sammeln und eine eigene kleine Basis errichten.

## Phase 4 – Sonnensystem und interplanetare Reisen

**Ziel:** Mehrere unterschiedliche Himmelskörper spielbar machen.

Aufgaben:

- Sonnensystem generieren.
- Mehrere Planeten und Monde.
- Unterschiedliche Planetentypen und Biome.
- Planetenspezifische Ressourcen.
- Navigation und Zielauswahl.
- Interplanetarer Flug.
- Treibstoffsystem.
- Ressourcen transportieren.

Ergebnis: Der Spieler kann zwischen verschiedenen Planeten reisen und diese erschließen.

## Phase 5 – Raumschiffbau und technische Systeme

**Ziel:** Eigene Raumschiffe entwickeln und modifizieren.

Aufgaben:

- Bewegliches Voxel-Grid für Schiffe.
- Schiffskomponenten.
- Antrieb und Reaktor.
- Energieversorgung.
- Frachträume.
- Schiffsmodifikationen.
- Masse und Schwerpunkt.
- Schiff speichern und laden.

Ergebnis: Der Spieler kann eigene Raumschiffe bauen und verbessern.

## Phase 6 – Basen, Automatisierung und Erweiterungen

**Ziel:** Langfristige Spieltiefe schaffen.

Mögliche Erweiterungen:

- Automatisierte Ressourcenförderung.
- Produktionsketten.
- Raumstationen.
- Asteroidenbergbau.
- Neue Werkzeuge und Technologien.
- Außerirdische Pflanzen und Lebensformen.
- Verlassene Anlagen und Wracks.
- Forschungs- und Entdeckungsmechaniken.
- Größere Sonnensysteme.
- Optionale Multiplayer-Funktion.

Diese Phase ist bewusst offen gehalten.

# 8. MVP – Der erste spielbare Prototyp

Der erste Prototyp soll bewusst klein bleiben.

Er enthält:

- Ein Sonnensystem.
- Einen Stern.
- Einen kugelförmigen Planeten.
- Eine einfache Atmosphäre.
- Prozedural generiertes Terrain.
- Begehbare Voxel-Oberfläche.
- Ein vorgefertigtes Raumschiff.
- Flug zwischen Orbit und Oberfläche.
- Landung und Abheben.
- Mining und Building.
- Einfaches Inventar.
- Einfache Ressourcen.
- Eine Werkbank.
- Eine kleine Basis.
- Lokales Speichern.

**Nicht Bestandteil des MVP:**

- Multiplayer.
- Komplexe Raumschiffkonstruktion.
- Umfangreiche Produktionsketten.
- Komplexe Gegner-KI.
- Quests und umfangreiche Story.
- Große Universen mit hunderten Planeten.
- Komplexe Überlebensmechaniken.
- Vollständige Simulation sämtlicher physikalischer Vorgänge.

Das MVP muss nicht besonders umfangreich sein. Es muss den zentralen Spielkreislauf überzeugend demonstrieren.

# 9. Visuelle Gestaltung

Voxelverse soll eine eigenständige, stilisierte 3D-Grafik erhalten.

Grundrichtung:

- Minecraft-inspirierte Blockstrukturen.
- Kugelförmige, glaubwürdig wirkende Planeten.
- Stylisierte Landschaften und Biome.
- Technisch wirkende Raumschiffe.
- Gut erkennbare Ressourcen und Gebäude.
- Atmosphärische Beleuchtung und Weltraumdarstellung.

Die Grafik soll nicht versuchen, Fotorealismus zu erreichen.

Wichtiger sind eine konsistente visuelle Sprache, interessante Landschaften und ein überzeugender Maßstab zwischen Spieler, Gebäuden, Schiffen und Planeten.

Die Blockstrukturen dürfen klar erkennbar sein. Die Planeten sollen aus dem Weltraum trotzdem wie zusammenhängende Himmelskörper wirken.

# 10. Entwicklungsprinzipien

Für die gesamte Entwicklung gelten folgende Grundsätze:

1. **Spielbarkeit vor technischer Perfektion:** Möglichst früh einen spielbaren Prototyp erstellen.
2. **Vertikale Entwicklung:** Nicht erst alle Systeme einzeln fertigstellen, sondern früh zusammenführen.
3. **Wiederverwendung:** Bestehende Voxel- und Space-Codebasen als Ausgangspunkt verwenden.
4. **Modulare Architektur:** Neue Mechaniken sollen ergänzt werden können, ohne das Fundament neu zu schreiben.
5. **Performance von Anfang an:** LOD, Chunk-Streaming und effizientes Rendering früh berücksichtigen.
6. **Singleplayer zuerst:** Multiplayer bleibt eine spätere Erweiterung.
7. **Kleine, überprüfbare Meilensteine:** Jede Entwicklungsphase muss ein konkret spielbares Ergebnis liefern.
8. **KI-gestützte Entwicklung:** Anforderungen, Architektur und Tests werden schrittweise konkretisiert. KI übernimmt möglichst viel Implementierung; jede wichtige Funktion wird im Browser überprüft.

# 11. Prioritäten und offene Architekturentscheidungen

Folgende Entscheidungen gelten zunächst als Projektvorgaben:

| Thema             | Vorgabe                              |
| ----------------- | ------------------------------------ |
| Spielname         | Voxelverse                           |
| Genre             | Space Sandbox                        |
| Perspektive       | 3D, frei bewegliche Kamera           |
| Rendering         | Three.js                             |
| Planetengeometrie | Cube-Sphere                          |
| Oberflächen       | Modifizierbare Voxel                 |
| Terrain-LOD       | Quadtree                             |
| Blockgröße        | 1 m als logische Einheit             |
| Prototyp-Planet   | 5 km Radius                          |
| Flugsteuerung     | Arcade mit vereinfachter Physik      |
| Raumschiffe       | Zunächst vorgefertigt, später baubar |
| Weltgenerierung   | Prozedural und Seed-basiert          |
| Spielmodus        | Singleplayer                         |
| Speicherung       | IndexedDB                            |
| Multiplayer       | Spätere Option                       |

Noch zu untersuchen und nicht vorschnell festzulegen:

- Wie Terrain-Änderungen effizient auf die grobe Planetendarstellung übertragen werden.
- Wie Quadtree-Patches und Voxel-Chunks nahtlos zusammenarbeiten.
- Wie die Voxel-Auflösung an unterschiedliche Planetengrößen angepasst wird.
- Wie bewegliche Voxel-Schiffe performant simuliert werden.
- Wie Weltzustände und Chunk-Daten effizient gespeichert werden.
- Wie weit die vorhandenen Codebasen wiederverwendet werden können.

# 12. Langfristige Erweiterungsmöglichkeiten

Nach einem erfolgreichen Grundspiel kann Voxelverse schrittweise wachsen.

**Erkundung**

- Weitere Sonnensysteme.
- Besondere Planeten und seltene Biome.
- Unterirdische Höhlen und Kavernen.
- Ozeane und Unterwassererkundung.
- Asteroiden und Raumwracks.

**Technik**

- Komplexere Raumschiffe.
- Raumstationen.
- Automatisierung.
- Energie- und Produktionsnetzwerke.
- Erweiterte Navigation und Scanner.

**Spielwelt**

- Außerirdische Lebensformen.
- Seltene Entdeckungen.
- Verlassene Zivilisationen.
- Forschungsmissionen.
- Kleine Geschichten und Ereignisse.

**Spielmechaniken**

- Handel.
- Kolonisierung.
- Transportmissionen.
- Verteidigung von Außenposten.
- Optionale Gefahren und Gegner.
- Multiplayer und gemeinsames Bauen.

Diese Elemente sind keine Voraussetzung für das Grundspiel. Sie sollen erst dann entwickelt werden, wenn die zentralen Systeme stabil funktionieren.

---

# 13. Definition des Projekterfolgs

Voxelverse hat sein erstes Entwicklungsziel erreicht, wenn folgender Ablauf funktioniert:

Der Spieler startet mit einem Raumschiff im Orbit eines prozedural generierten Planeten. Er fliegt auf den Planeten zu, erkennt zunehmend die Details der Landschaft und landet ohne Ladebildschirm auf der Oberfläche.

Dort steigt er aus, erkundet die Umgebung, baut Ressourcen ab und errichtet mit diesen Materialien eine kleine Basis.

Anschließend kehrt er zu seinem Raumschiff zurück, startet und fliegt wieder in den Weltraum.

Der Planet ist dabei kein statischer Hintergrund. Die vom Spieler veränderte Welt bleibt erhalten. Er kann jederzeit zurückkehren und seine Arbeit fortsetzen.

**Das ist Voxelverse in seiner kleinsten vollständigen Form.**

Alle weiteren Systeme sollen dieses Grundkonzept erweitern, vertiefen und bereichern – nicht davon ablenken.

**Leitgedanke: Explore. Mine. Build. Fly. Repeat.**
