/**
 * Onboarding „erste 15 Minuten“ (entwicklungsplan Phase 3): eine kleine Checkliste, die sich
 * aus dem Spielgeschehen selbst abhakt – ohne Tutorial-Fenster, ohne Pflichtschritt.
 */
export type OnboardingStep = 'move' | 'mine' | 'place' | 'scan' | 'craft' | 'log' | 'blueprint';

export const ONBOARDING_STEPS: { id: OnboardingStep; text: string; story: boolean }[] = [
  { id: 'move', text: 'Laufe ein paar Schritte (WASD)', story: false },
  { id: 'mine', text: 'Baue einen Block ab (linke Maustaste halten)', story: false },
  { id: 'place', text: 'Setze einen Block (rechte Maustaste)', story: false },
  { id: 'scan', text: 'Scanne nach Erz (G)', story: false },
  { id: 'craft', text: 'Stelle eine Werkbank her und öffne sie (I, Rechtsklick)', story: false },
  { id: 'log', text: 'Finde ein Log des Wracks und lies es (E)', story: true },
  { id: 'blueprint', text: 'Nimm die Blaupause im Wrack auf (E)', story: true },
];

/** Schritte, die im jeweiligen Modus gelten. */
export function stepsFor(story: boolean): typeof ONBOARDING_STEPS {
  return ONBOARDING_STEPS.filter((s) => !s.story || story);
}

export class Onboarding {
  private readonly done = new Set<OnboardingStep>();
  /** Wird nach jeder Änderung aufgerufen, damit das HUD neu zeichnet. */
  onChange: (() => void) | null = null;

  constructor(private readonly story: boolean) {}

  mark(step: OnboardingStep): void {
    if (this.done.has(step)) return;
    if (!stepsFor(this.story).some((s) => s.id === step)) return;
    this.done.add(step);
    this.onChange?.();
  }

  isDone(step: OnboardingStep): boolean {
    return this.done.has(step);
  }

  get complete(): boolean {
    return stepsFor(this.story).every((s) => this.done.has(s.id));
  }

  get items(): { text: string; done: boolean }[] {
    return stepsFor(this.story).map((s) => ({ text: s.text, done: this.done.has(s.id) }));
  }

  toJSON(): OnboardingStep[] {
    return [...this.done];
  }

  /** Unbekannte Schritte werden ignoriert. */
  fromJSON(data: unknown): void {
    if (!Array.isArray(data)) return;
    const known = new Set<string>(ONBOARDING_STEPS.map((s) => s.id));
    for (const id of data) {
      if (typeof id === 'string' && known.has(id)) this.done.add(id as OnboardingStep);
    }
  }
}
