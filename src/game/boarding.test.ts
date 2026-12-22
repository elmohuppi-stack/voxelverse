import { describe, expect, it } from 'vitest';
import { BOARD_S, boardPose } from './boarding';

describe('boardPose', () => {
  it('beginnt am Boden mit geschlossener Kanzel', () => {
    expect(boardPose(0)).toEqual({ canopy: 0, jump: 0, done: false });
  });

  it('springt erst bei offener Kanzel', () => {
    const p = boardPose(0.35);
    expect(p.canopy).toBe(1);
    expect(p.jump).toBe(0);
  });

  it('endet im Sitz mit geschlossener Kanzel', () => {
    const p = boardPose(BOARD_S);
    expect(p).toEqual({ canopy: 0, jump: 1, done: true });
  });
});
