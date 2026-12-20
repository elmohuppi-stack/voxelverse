# VOXELVERSE – Story: Bewertung und gewählte Prämisse

**Gegenstand:** [story-ideas.md](./story-ideas.md) (drei Original-Ideen, Archiv) · **Rahmen:** [konzept.md](./konzept.md)
**Ergebnis:** Idee 1 „Die Erben der verlorenen Expedition“ als Rahmenprämisse, angereichert mit Elementen aus Idee 2 und 3.

---

## 1. Kurzurteil

Voxelverse ist eine Sandbox auf prozeduralen Seeds; der MVP schließt Questsystem und Cutscenes aus. Die Story muss **ein „Warum“ fürs Sandboxen liefern, kein Skript**.

**Idee 1 gewinnt**, weil:

- Ihr Einstieg (beschädigtes Schiff, unbekannter Planet, überleben, reparieren, starten) genau der MVP-Erfolgsdefinition entspricht (konzept.md §10).
- Sie die geplanten POIs (Stationen, Wracks, alte Maschinen) und den Scanner („technische Signale“) begründet.
- Sie auf jedem Seed funktioniert: Die Expedition war überall; fragmentierte Logs in beliebiger Reihenfolge.
- Verfallene Anlagen im Voxel-Stil billig und gut lesbar sind. Subnautica hat dieses Modell erfolgreich umgesetzt.

| Kriterium | 1 – Erben | 2 – Maschinenbauer | 3 – Arche |
| --- | --- | --- | --- |
| Einstieg / erste 10 Minuten | 5 | 2 | 4 |
| Trägt die Kernschleife | 5 | 4 | 5 |
| Passt zu prozeduralen Seeds | 5 | 4 | 4 |
| Aufwand (Browser, Solo + KI) | 4 | 2 | 3 |
| Emotionale Bindung | 4 | 3 | 5 |
| Langfriststruktur | 4 | 5 | 5 |
| Ton / Grafik | 5 | 4 | 4 |
| MVP-Kompatibilität | 5 | 3 | 4 |
| **Summe** | **37** | **27** | **34** |

- **Idee 3 (Arche):** knapp Zweiter – stärkste Makro-Progression und Bindung, aber mehr handgeschriebene Struktur (Arche, Module, NPCs). Übernahme: „Das Schiff ist dein Zuhause und wächst mit dir“; geborgene Expeditionsmodule als Meilensteine.
- **Idee 2 (Maschinenbauer):** als Hauptprämisse zu schwach (kein früher Motivationsgrund; planetare Maschinen = globale Terrain-Neugenerierung, zu schwer für den Browser). Übernahme: das Maschinen-Netzwerk als tiefste Mysteriumsebene und Endgame (Phase 6+).

## 2. Gewählte Prämisse

> Du erwachst im Orbit eines unbekannten Planeten an Bord eines beschädigten Schiffs der verschollenen Expedition. Du musst landen, überleben, dein Schiff reparieren – und die Spur der Expedition aufnehmen, Planet für Planet.

Vor Jahrhunderten brach eine große Expedition auf, einen unbekannten Teil der Galaxis zu erforschen. Sie hinterließ verlassene Stationen, Wracks und seltsame Maschinen – und verschwand.

Der Spieler ist ein Nachzügler der Expedition. Nach einem havarierten Anflug lag er seitdem in **Notfall-Kryostasis**; die Schiffssysteme weckten ihn, als die Umlaufbahn instabil wurde. Sein Logbuch ist beschädigt, der Auftrag bekannt: die Expedition wiederfinden. Bei der Erkundung zeigt sich: Die Expedition ist nicht gescheitert – sie hat etwas gefunden, das sie dazu brachte, ihre Pläne aufzugeben. Und die alten Anlagen scheinen auf sein Schiff zu reagieren.

**Zentrales Geheimnis:** Was hat die Expedition gefunden – und warum reagieren die Maschinen der Alten auf dieses Schiff? (Vorschlag: Das Schiff trägt ein geborgenes Kernteil der Expedition bzw. einen Reaktortyp, auf den die alten Systeme ansprechen.)

### Abweichungen von der Original-Idee

| Original | Gewählte Fassung | Grund |
| --- | --- | --- |
| Erwachen **auf dem Planeten**, Amnesie | Erwachen **im Orbit**, Kryostasis erklärt die Jahrhunderte; Identität unklar, Auftrag bekannt (Logbuch beschädigt) | Entspricht der Erfolgsdefinition (Start im Orbit); Amnesie-Klischee vermeiden; Zeitloch schließen |
| „Auserwählter“, auf den Anlagen reagieren | Schiff trägt geborgenes Kernteil/Reaktortyp | Reaktion ist begründet, nicht schicksalhaft |
| Expedition „nicht gescheitert“ | unverändert | trägt das zentrale Geheimnis |

## 3. Struktur: Drei Akte

| Akt | Phasen | Inhalt |
| --- | --- | --- |
| Akt 1 – Gestrandet | 1–3 | Notlandung, überleben, Schiff reparieren, erste Station: „Die Expedition war hier.“ |
| Akt 2 – Die Spur | 4–5 | Der Spur folgen; jeder Planetentyp erzählt ein Kapitel; Technik rekonstruieren, Schiff ausbauen |
| Akt 3 – Die Enthüllung | 6+ | Das Netzwerk und die Entscheidung: verstehen, reaktivieren, weiterziehen |

**Planetentyp → Kapitel** (Beispiel für Akt 2, ab Phase 4; das Startsystem hat 3 Planeten + 1 Mond, die Tabelle wächst mit):

| Planetentyp | Fundort | Erkenntnis |
| --- | --- | --- |
| Felsiger Mond | Bergbaustation | Die Expedition suchte Rohstoffe im ganzen System |
| Erdähnlicher Planet | Biolabor / Kolonie | Sie wollten bleiben – dann brachen sie ab |
| Eisplanet | Observatorium | Sie beobachteten etwas im System |
| Wüstenplanet (später) | Werkstatt / Maschinenhalle | Hier entstand die Technologie, die auf das Schiff reagiert |
| Vulkanischer Planet (später) | Reaktorstation | Die Maschinen wurden nicht gebaut, sondern gefunden |

## 4. Erzählform und Content-Plan

Ausschließlich über vorhandene Systeme:

- **POIs:** 3–5 modulare Archetypen (Wrack, Bergbaustation, Biolabor, Observatorium …), prozedural platziert, pro Planetentyp variiert.
- **Logs:** kurze Text-/Audio-Fragmente, beliebige Reihenfolge, in der Sammlung nachlesbar. DE/EN-Strings von Anfang an.
- **Scanner:** findet technische Signale, markiert POIs; Ausbaustufe bestimmt die Reichweite.
- **Blaupausen:** Funde schalten Rezepte frei – Tech-Fortschritt ist Story-Fortschritt.
- **Kernmodule:** 4–6 Bergungsobjekte über die Himmelskörper verteilt; jedes erweitert das Schiff und erschließt neue Reichweite (Phase 4/5).

**Nicht verwenden:** Questmarker-Pflichten, Cutscenes, handgeschriebene Planetenfolgen, feste Orte außerhalb des Seeds. Die Prämisse ist Seed-unabhängig; nur die POI-Verteilung variiert.

## 5. MVP-Umfang der Story (deckungsgleich mit konzept.md §9)

**Enthalten:** Notlandung als Einstieg (Erwachen im Orbit) · **1 Wrack-POI** auf dem Prototyp-Planeten · **3 Logs**, die andeuten, dass die Expedition existierte und verschwand · Scanner zeigt ein technisches Signal · **1 Blaupause** aus dem Fundstück. Kein Modul-Zwang, kein Fortschritts-Gate.

**Nicht enthalten:** Kernmodule/Schiffsausbau (Phase 4/5) · Maschinen-Netzwerk/Enthüllung (Phase 6+) · NPCs/Überlebende · mehrere Akte oder ein Ende.

## 6. Offene Punkte

- Genaue Begründung, warum die Anlagen auf das Schiff reagieren (Vorschlag: geborgenes Kernteil) – vor dem ersten Log-Text entscheiden.
- Inhalt der 3 MVP-Logs (Schreibtisch-Phase von Phase 3).
- Ob „Spuren von Überlebenden“ später dazukommen (Phase 6+, optional).
