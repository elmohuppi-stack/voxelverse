# VOXELVERSE – Story-Review: Bewertung der drei Ideen und Auswahl der Prämisse

**Gegenstand:** [story-ideas.md](./story-ideas.md) – die drei ursprünglichen Story-Ideen  
**Grundlage:** [konzept.md](./konzept.md), [review.md](./review.md)  
**Ergebnis:** Story 1 („Die Erben der verlorenen Expedition“) als Rahmenprämisse, angereichert mit Elementen aus Story 2 und Story 3  
**Weiterverwendung:** Die gewählte Prämisse fließt in [konzept.md](./konzept.md) (§2.5) und [README.md](../README.md) ein

---

# 1. Kurzurteil

Voxelverse ist eine Sandbox auf prozeduralen Seeds; der MVP schließt „Quests und umfangreiche Story“ aus (§8 des Konzepts). Die Story muss deshalb **ein „Warum“ fürs Sandboxen liefern, kein Skript**.

Geprüft wurden die drei Original-Ideen aus [story-ideas.md](./story-ideas.md). Gemessen daran passt **Story 1 „Die Erben der verlorenen Expedition“** am besten:

- Ihr Einstieg (beschädigtes Schiff, unbekannter Planet, überleben, reparieren, starten) ist derselbe Moment, den das Konzept als MVP-Erfolgsdefinition beschreibt (§13).
- Sie erklärt die bereits geplanten POIs aus §2.5 (verlassene Forschungsstationen, Wracks, seltene Komponenten) und den Scanner aus §5.6 („technische Signale“).
- Sie funktioniert auf jedem Seed: Die Expedition war überall, die Handlung wird über fragmentierte Logs in beliebiger Reihenfolge erzählt.
- Sie passt zum Voxel-Ton: verfallene Anlagen und alte Maschinen sind aus Blöcken billig zu bauen und gut lesbar.

**Story 3 („Die letzte Arche der Menschheit“)** ist ein knapper Zweiter: stärkste Makro-Progression und emotionale Bindung, aber mehr handgeschriebene Struktur (Arche, Module, Überlebende). Ihre tragenden Mechaniken werden übernommen („Das Schiff ist dein Zuhause und wächst mit dir“, Bergungsmodule als Meilensteine).

**Story 2 („Die Maschinenbauer des Universums“)** ist als Hauptprämisse zu schwach (kein früher Motivationsgrund, planetare Maschinen technisch zu schwer für den Browser-MVP), aber als **tiefste Mysteriumsebene und Endgame** wertvoll.

---

# 2. Bewertungskriterien

| Kriterium                    | Warum es für Voxelverse zählt                                     |
| ---------------------------- | ----------------------------------------------------------------- |
| Einstieg & erste 10 Minuten  | Ein Browser-Spiel braucht einen sofort verständlichen Start       |
| Trägt die Kernschleife       | Muss Mining, Crafting, Bauen, Reisen und Upgrades motivieren      |
| Passt zu prozeduralen Seeds  | Darf nicht an festen Orten oder handgeschriebenen Planeten hängen |
| Aufwand (Browser, Solo + KI) | Muss mit begrenzten Mitteln umsetzbar bleiben                     |
| Emotionale Bindung           | Gibt dem Sandbox-Spiel ein langfristiges „Wofür“                  |
| Langfriststruktur            | Muss mit den Phasen 4–6 mitwachsen können                         |
| Ton / Grafik                 | Muss zum stilisierten Voxel-Look passen                           |
| MVP-Kompatibilität           | Muss ohne Questsystem und ohne Cutscenes funktionieren            |

## Vergleichstabelle

| Kriterium                    | 1 – Erben | 2 – Maschinenbauer | 3 – Arche |
| ---------------------------- | --------- | ------------------ | --------- |
| Einstieg & erste 10 Minuten  | 5         | 2                  | 4         |
| Trägt die Kernschleife       | 5         | 4                  | 5         |
| Passt zu prozeduralen Seeds  | 5         | 4                  | 4         |
| Aufwand (Browser, Solo + KI) | 4         | 2                  | 3         |
| Emotionale Bindung           | 4         | 3                  | 5         |
| Langfriststruktur            | 4         | 5                  | 5         |
| Ton / Grafik                 | 5         | 4                  | 4         |
| MVP-Kompatibilität           | 5         | 3                  | 4         |
| **Summe**                    | **37**    | **27**             | **34**    |

---

# 3. Bewertung der drei Ideen

## 3.1 Die Erben der verlorenen Expedition

**Passt, weil …**

- Der Einstieg ist der MVP-Moment: Notlandung → aussteigen → überleben → Schiff reparieren → starten.
- Die Expedition liefert die Begründung für alle geplanten POIs (Stationen, Wracks, alte Maschinen) und für den Scanner.
- Die Handlung ist modular: Logs, Funde und Blaupausen können in beliebiger Reihenfolge entdeckt werden – ideal für prozedurale Welten und kurze Browser-Sessions.
- Subnautica (im Konzept als Vorbild genannt) hat genau dieses Modell erfolgreich umgesetzt: abgestürztes Schiff, Wracks, Logs, Blaupausen.

**Schwächen und Gegenmittel**

| Schwäche                                                                         | Gegenmittel                                                                                                                |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Amnesie-Klischee                                                                 | Identität unklar, aber Auftrag bekannt: Der Spieler ist ein Nachzügler der Expedition, sein Logbuch ist beschädigt         |
| „Warum reagieren die Anlagen auf mein Schiff?“ wirkt wie eine Auserwählten-Falle | Bodnen: Das Schiff trägt ein geborgenes Kernteil der Expedition bzw. einen Reaktortyp, auf den die alten Systeme reagieren |
| Schiffsausbau wird nicht motiviert                                               | Von Story 3 übernehmen: Expeditionsmodule erweitern das Schiff                                                             |
| Die Auflösung muss designt werden                                                | Story 2 als tiefste Schicht nutzen (das Maschinen-Netzwerk)                                                                |

## 3.2 Die Maschinenbauer des Universums

**Stärken**

- Beste thematische Passung zu Crafting und Bauen („Maschinen aus gefundenen Komponenten bauen“).
- Clarke-/Rama-Stimmung; Megastrukturen sind im Voxel-Stil visuell stark.
- „Teil des Netzwerks werden“ ist ein gutes Endgame und sandbox-verträglich.

**Warum nicht als Rahmenprämisse**

- Kein früher Motivationsgrund: „Aktiviere eine kleine Maschine“ ist für die ersten 10 Minuten beliebig; Überleben, Reparieren und Bauen werden nicht erklärt.
- „Planetare Maschinen, die Atmosphäre, Temperatur oder Landschaft verändern“ heißt globale Terrain- und Biom-Neugenerierung – zu schwer für Browser und MVP.
- Kilometerlange Ringe und künstliche Monde passen nicht zur geplanten Skala (5-km-Planeten, statisches Sonnensystem).
- Das Mysterium ist abstrakt; für kurze Sessions fehlt der persönliche Einsatz.

**Empfehlung:** Als spätere Schicht und Endgame einbauen (Phase 6+), nicht als Basis.

## 3.3 Die letzte Arche der Menschheit

**Stärken**

- Stärkste Makro-Progression: Arche-Module im Sonnensystem verstreut → jedes Modul verlangt besseres Schiff und bessere Werkzeuge → natürliches Gating.
- Stärkste emotionale Bindung: letzter Mensch, Suche nach Überlebenden, „Zuhause“.
- Motiviert den Schiffsausbau (§2.3, Phase 5) und passt zu späterem Multiplayer („andere Überlebende = andere Spieler“).

**Schwächen**

- Vertraute Trope; die „Erde“-Rahmung wirkt weniger unendlich als ein Expeditions-Setting.
- „Überlebende finden“ zieht NPC- und Story-Aufwand nach sich (das Konzept schließt komplexe KI aus).
- Ein handgeschriebenes Artefakt („die Arche“) pro Seed.
- Nach dem Arche-Fund fehlt zunächst ein Grund weiterzureisen (lösbar über den Auftrag „neue Heimat finden“).

**Empfehlung:** Zweite Wahl; die tragenden Mechaniken in die gewählte Prämisse übernehmen.

---

# 4. Empfehlung: Story 1 als Rahmen, gezielt angereichert

**Rahmen:** Story 1 – Erben der Expedition (POIs, Scanner, Blaupausen, Absturz-Start, prozedurale Verteilung, Voxel-Ton).

**Von Story 3 übernehmen**

- „Das Schiff ist dein Zuhause und wächst mit dir“ – geborgene Expeditionsmodule erweitern es (Antrieb, Fracht, Energie).
- 4–6 Kernmodule als Meilensteine, verteilt über die Himmelskörper des Systems → Kopplung an Phase 4 (interplanetare Reisen) und Phase 5 (Schiffsausbau).
- Später optional: „Spuren von Überlebenden“ als Erweiterung.

**Von Story 2 übernehmen**

- Das „Maschinen-Netzwerk“ als tiefste Schicht des Rätsels (Was hat die Expedition gefunden? Warum reagieren die Anlagen auf dein Schiff?).
- Als Endgame-Ziel von Phase 6+: planetare Maschinen reaktivieren.

---

# 5. Gewählte Prämisse

**Ein Satz:**

> Du erwachst im Orbit eines unbekannten Planeten an Bord eines beschädigten Schiffs der verschollenen Expedition. Du musst landen, überleben, dein Schiff reparieren – und die Spur der Expedition aufnehmen, Planet für Planet.

**Kurzfassung:**

Vor Jahrhunderten brach eine große Expedition auf, um einen unbekannten Teil der Galaxis zu erforschen. Sie hinterließ verlassene Stationen, Wracks und seltsame Maschinen – und verschwand.

Der Spieler erwacht im Orbit eines unbekannten Planeten an Bord eines beschädigten Schiffs der Expedition. Sein Logbuch ist beschädigt, der Auftrag bekannt: die Expedition wiederfinden. Bei der Erkundung entdeckt er, dass die Expedition nicht gescheitert ist – sie hat etwas gefunden, das sie dazu brachte, ihre Pläne aufzugeben. Und die alten Anlagen scheinen auf sein Schiff zu reagieren.

**Das zentrale Geheimnis:** Was hat die Expedition gefunden – und was bedeutet es, dass die Maschinen der Alten auf dieses Schiff reagieren?

## 5.1 Abweichungen von der Original-Idee

Die gewählte Prämisse übernimmt Idee 1 aus [story-ideas.md](./story-ideas.md); angepasst werden zwei Punkte:

| Original-Idee | Gewählte Fassung | Grund |
| --- | --- | --- |
| Der Spieler erwacht in einem beschädigten Raumschiff **auf einem unbekannten Planeten** | Der Spieler erwacht **im Orbit** im beschädigten Schiff und landet notgedrungen | Entspricht der MVP-Erfolgsdefinition in §13 des Konzepts (Start im Orbit → Landung → Oberfläche → Start) |
| Der Spieler weiß nicht, wer er ist (Amnesie) | Identität unklar, Auftrag bekannt (Logbuch beschädigt) | Amnesie-Klischee vermeiden; der Einstieg bleibt rätselhaft |
| Expedition „nicht gescheitert“, Mitglieder gaben ihre Pläne auf | unverändert übernommen | trägt das zentrale Geheimnis |

---

# 6. Struktur: Drei Akte, drei Phasen

| Akt                    | Phasen (Konzept) | Inhalt                                                                                                 |
| ---------------------- | ---------------- | ------------------------------------------------------------------------------------------------------ |
| Akt 1 – Gestrandet     | Phase 1–3        | Notlandung, überleben, Schiff reparieren, erste Station finden: „Die Expedition war hier.“             |
| Akt 2 – Die Spur       | Phase 4–5        | Der Spur folgen; jeder Planetentyp erzählt ein Kapitel; Technik rekonstruieren und das Schiff ausbauen |
| Akt 3 – Die Enthüllung | Phase 6+         | Das Netzwerk und die Entscheidung: verstehen, reaktivieren, weiterziehen                               |

**Vorschlag für die Zuordnung Planetentyp → Kapitel** (kann pro Planetentyp variiert werden):

| Planetentyp         | Fundort                    | Was der Spieler erfährt                                    |
| ------------------- | -------------------------- | ---------------------------------------------------------- |
| Felsiger Mond       | Bergbaustation             | Die Expedition suchte Rohstoffe im ganzen System           |
| Erdähnlicher Planet | Biolabor / Kolonie         | Sie wollten bleiben – dann brachen sie ab                  |
| Eisplanet           | Observatorium              | Sie beobachteten etwas im System                           |
| Wüstenplanet        | Werkstatt / Maschinenhalle | Hier entstand die Technologie, die auf das Schiff reagiert |
| Vulkanischer Planet | Reaktorstation             | Die Maschinen wurden nicht gebaut, sondern gefunden        |

---

# 7. Erzählform und Content-Plan

Die Story liefert das „Warum“, nicht ein Skript. Sie wird ausschließlich über vorhandene Systeme erzählt:

- **Umgebungserzählung:** verfallene Stationen, Wracks und alte Maschinen als modulare POI-Archetypen (3–5 Archetypen, prozedural platziert, pro Planetentyp variiert).
- **Logs:** kurze Text- oder Audio-Fragmente, in beliebiger Reihenfolge lesbar, in der Sammlung des Spielers nachlesbar.
- **Scanner:** findet „technische Signale“ (§5.6) und markiert POIs; die Ausbaustufe des Scanners bestimmt die Reichweite.
- **Blaupausen:** Fundstücke und Stationen schalten Rezepte frei – Tech-Fortschritt ist zugleich Story-Fortschritt.
- **Kernmodule:** 4–6 Bergungsobjekte, verteilt über die Himmelskörper; jedes erweitert das Schiff und erschließt neue Reichweite.

**Nicht verwenden:** Questmarker-Pflichten, Cutscenes, handgeschriebene Planetenfolgen, feste Orte außerhalb des Seeds.

---

# 8. MVP-Umfang der Story

**Im MVP enthalten**

- Notlandung als Einstieg: Der Spieler erwacht im Orbit im beschädigten Schiff und landet notgedrungen – das entspricht der Erfolgsdefinition in §13 des Konzepts.
- Ein bis zwei POI-Archetypen (z. B. Wrack und Bergbaustation) auf dem Prototyp-Planeten.
- Drei bis fünf Logs, die andeuten, dass die Expedition existierte und verschwand.
- Scanner zeigt „technische Signale“.
- Eine erste Blaupause aus einem Fundstück.
- Kein Modul-Zwang, kein Fortschritts-Gate.

**Nicht im MVP**

- Kernmodule und Schiffsausbau (Phase 4/5).
- Das Maschinen-Netzwerk und die Enthüllung (Phase 6+).
- Überlebende oder NPCs.
- Mehrere Akte oder ein Ende.

---

# 9. Offene Punkte

- Wie genau erklärt wird, warum die Anlagen auf das Schiff reagieren (Vorschlag: das Schiff trägt ein geborgenes Kernteil der Expedition).
- Ob die Amnesie ganz gestrichen wird (Vorschlag: Identität unklar, Auftrag bekannt).
- Ob die Prämisse pro Seed identisch bleibt (Vorschlag: ja – die Prämisse ist Seed-unabhängig, nur die POI-Verteilung variiert).
- Ob und wann Story-Texte lokalisiert werden (Empfehlung: DE/EN-Strings von Anfang an).

---

# 10. Dokumente und Rollen

| Dokument | Rolle |
| --- | --- |
| [story-ideas.md](./story-ideas.md) | Ursprüngliche Ideensammlung (drei Ideen) |
| story-review.md (dieses Dokument) | Bewertung der Ideen, Auswahl, gewählte Prämisse, 3-Akt-Struktur, MVP-Umfang |
| [konzept.md](./konzept.md) | Spielkonzept; verweist auf den Erzählrahmen |
| [review.md](./review.md) | Review des Spielkonzepts |
| [../README.md](../README.md) | Kurzfassung der Kernideen |
