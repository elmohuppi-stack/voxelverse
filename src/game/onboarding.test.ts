import { describe, expect, it } from 'vitest';
import { Onboarding, stepsFor } from './onboarding';

describe('Onboarding', () => {
  it('Creative kennt keine Story-Schritte', () => {
    expect(stepsFor(false).some((s) => s.story)).toBe(false);
    expect(stepsFor(true)).toHaveLength(7);
  });

  it('hakt Schritte ab, ignoriert Doppelte und fremde Story-Schritte', () => {
    const o = new Onboarding(false);
    o.mark('mine');
    o.mark('mine');
    o.mark('log');
    expect(o.isDone('mine')).toBe(true);
    expect(o.isDone('log')).toBe(false);
    expect(o.items.filter((i) => i.done)).toHaveLength(1);
  });

  it('ist erst komplett, wenn alle Schritte des Modus erledigt sind', () => {
    const o = new Onboarding(false);
    for (const s of stepsFor(false)) o.mark(s.id);
    expect(o.complete).toBe(true);
  });

  it('speichert und lädt den Stand', () => {
    const a = new Onboarding(true);
    a.mark('move');
    a.mark('blueprint');
    const b = new Onboarding(true);
    b.fromJSON(JSON.parse(JSON.stringify(a.toJSON())));
    expect(b.isDone('move')).toBe(true);
    expect(b.isDone('blueprint')).toBe(true);
    b.fromJSON(['nope', 42]);
    expect(b.items.filter((i) => i.done)).toHaveLength(2);
  });
});
