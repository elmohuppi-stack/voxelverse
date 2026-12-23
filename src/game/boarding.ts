/** Ablauf des Einsteigens: Kanzel auf, Sprung in den Sitz, Kanzel zu. */
export const BOARD_S = 1.6;
const OPEN_END = 0.35;
const JUMP_END = 1.2;

export interface BoardPose {
  /** Kanzel: 0 zu, 1 offen. */
  canopy: number;
  /** Sprung: 0 am Boden, 1 im Sitz. */
  jump: number;
  done: boolean;
}

const smooth = (x: number): number => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

export function boardPose(t: number): BoardPose {
  return {
    canopy: t < JUMP_END ? smooth(t / OPEN_END) : 1 - smooth((t - JUMP_END) / (BOARD_S - JUMP_END)),
    jump: smooth((t - OPEN_END) / (JUMP_END - OPEN_END)),
    done: t >= BOARD_S,
  };
}

/** Aussteigen ist das Einsteigen rückwärts: `jump` läuft vom Sitz (1) zum Boden (0). */
export function exitPose(t: number): BoardPose {
  const p = boardPose(t);
  return { ...p, jump: 1 - p.jump };
}
