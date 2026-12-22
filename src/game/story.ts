import * as THREE from 'three';
import { mulberry32 } from '../core/rng';

/**
 * Story-Minimum (konzept.md §9, story-review.md §5): 1 Wrack-POI, 3 Logs, 1 Blaupause.
 * Lage ist seed-abhängig und liegt nahe dem Spawn, damit der MVP ohne Suche erreichbar ist.
 * Nur im Story-Modus aktiv (Creative bleibt frei von Fortschritt).
 */

/** Item-Id der Blaupause (Items liegen ab 100, siehe inventory.ts). */
export const ITEM_BLUEPRINT = 101;

export interface StoryLog {
  id: number;
  title: string;
  text: string;
}

/** Platzhaltertexte – Inhalt und Reihenfolge sind in story-review.md §6 noch offen. */
export const STORY_LOGS: StoryLog[] = [
  {
    id: 0,
    title: 'Log 1 – Ankunft',
    text: 'Landung planmäßig. Die Anlage ist verlassen, aber die Energie läuft noch. Wir gehen der Quelle nach.',
  },
  {
    id: 1,
    title: 'Log 2 – Die Quelle',
    text: 'Die Anlagen reagieren auf etwas, das wir mitgebracht haben. Seitdem stehen die Lichter nie still.',
  },
  {
    id: 2,
    title: 'Log 3 – Letzter Eintrag',
    text: 'Das Team ist aufgebrochen. Wer das liest: Wir sind nicht verschollen. Wir sind weitergezogen.',
  },
];

export interface StoryLayout {
  /** Richtung des Wracks (Einheitsvektor, planet-lokal). */
  wreck: THREE.Vector3;
  /** Richtungen der drei Logs, nahe am Wrack. */
  logs: THREE.Vector3[];
  /** Blaupause liegt im Wrack. */
  blueprint: THREE.Vector3;
}

/** Richtung aus Offsets (m) in der Tangentialebene am Spawn, wie landmarks.ts. */
function layoutDir(
  up: THREE.Vector3,
  east: THREE.Vector3,
  north: THREE.Vector3,
  planetRadius: number,
  eastM: number,
  northM: number,
): THREE.Vector3 {
  return up
    .clone()
    .addScaledVector(east, eastM / planetRadius)
    .addScaledVector(north, northM / planetRadius)
    .normalize();
}

/**
 * Deterministische Lage: Wrack 60–120 m vom Spawn, Logs 5–9 m um das Wrack.
 * `spawnDir` ist die Spawn-Richtung (planet-lokal).
 */
export function storyLayout(seed: number, spawnDir: THREE.Vector3, planetRadius: number): StoryLayout {
  const rng = mulberry32(seed ^ 0x7a11);
  const up = spawnDir.clone().normalize();
  const ref = Math.abs(up.y) < 0.99 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const east = new THREE.Vector3().crossVectors(up, ref).normalize();
  const north = new THREE.Vector3().crossVectors(east, up).normalize();

  const angle = rng() * Math.PI * 2;
  const dist = 60 + rng() * 60;
  const wreckE = Math.cos(angle) * dist;
  const wreckN = Math.sin(angle) * dist;
  const wreck = layoutDir(up, east, north, planetRadius, wreckE, wreckN);

  const logs: THREE.Vector3[] = [];
  for (let i = 0; i < STORY_LOGS.length; i++) {
    const a = rng() * Math.PI * 2;
    const d = 5 + rng() * 4;
    logs.push(layoutDir(up, east, north, planetRadius, wreckE + Math.cos(a) * d, wreckN + Math.sin(a) * d));
  }
  return { wreck, logs, blueprint: wreck.clone() };
}

/** Fortschritt: gelesene Logs und eingesammelte Blaupause; wird im Spielstand gespeichert. */
export class StoryProgress {
  readonly logsRead = new Set<number>();
  blueprintTaken = false;

  readLog(id: number): boolean {
    if (this.logsRead.has(id)) return false;
    this.logsRead.add(id);
    return true;
  }

  get complete(): boolean {
    return this.logsRead.size === STORY_LOGS.length && this.blueprintTaken;
  }

  toJSON(): { logs: number[]; blueprint: boolean } {
    return { logs: [...this.logsRead], blueprint: this.blueprintTaken };
  }

  /** Kaputte Daten werden ignoriert; gültige Log-Ids bleiben erhalten. */
  fromJSON(data: unknown): void {
    if (!data || typeof data !== 'object') return;
    const d = data as { logs?: unknown; blueprint?: unknown };
    this.logsRead.clear();
    if (Array.isArray(d.logs)) {
      for (const id of d.logs) {
        if (typeof id === 'number' && STORY_LOGS.some((l) => l.id === id)) this.logsRead.add(id);
      }
    }
    this.blueprintTaken = d.blueprint === true;
  }
}
