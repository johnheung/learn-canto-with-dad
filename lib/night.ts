import { Wave } from '@/lib/game';
import { LearnMode, Word } from '@/lib/types';
import { Rng, shuffle } from '@/lib/engine/random';

// Night Shift: wind-up toys are after the dumplings. Hear a word, shut the door with its meaning.
// Words and rounds come from planGame (lib/game.ts), shared with Lantern Catch.

export const DUMPLINGS = 3;
export const FULL_POWER = 100;
/** Power used by each action. Only shutting a wrong door can empty the battery. */
export const POWER_COST = { wrongDoor: 8, listen: 2, camera: 4 };
const POWER_BONUS = 5;

export type ToyId = 'bun' | 'teapot' | 'siumai' | 'steamer';
export const TOYS: ToyId[] = ['bun', 'teapot', 'siumai', 'steamer'];

export type NightLoss = 'dumplings' | 'power';

/** How long a toy takes to arrive: longer than a lantern falls, because she's working by ear. */
export function approachMs(score: number, visitIndex: number): number {
  return Math.round(Math.max(5000, 10000 - score * 350 - visitIndex * 120));
}

/** The clock on the wall: 12 AM at the start, 6 AM once every visit is over. */
export function clockLabel(visitsDone: number, visits: number): string {
  const hour = visits === 0 ? 0 : Math.min(6, Math.floor((visitsDone / visits) * 6));
  return `${hour === 0 ? 12 : hour} AM`;
}

/** Listening and the camera never use the last of the power, so asking for help can't end the night. */
export function canSpend(power: number, cost: number): boolean {
  return power > cost;
}

/** Points for leftover power, added at 6 AM. */
export function powerBonus(power: number): number {
  return Math.max(0, power) * POWER_BONUS;
}

/** A hallway the camera can rule out: any door still open that isn't the right one. */
export function emptyHallway(visit: Wave, ruledOut: number[], rng: Rng): number | null {
  const lanes = visit.options
    .map((_, lane) => lane)
    .filter((lane) => visit.options[lane].id !== visit.target.id && !ruledOut.includes(lane));
  return lanes.length > 0 ? shuffle(lanes, rng)[0] : null;
}

/** Tonight's words, once each, for the briefing before the shift. */
export function briefingWords(visits: Wave[]): Word[] {
  return [...new Map(visits.map((v) => [v.target.id, v.target])).values()];
}

/** Which toy comes: they take turns. */
export function toyFor(visitIndex: number): ToyId {
  return TOYS[visitIndex % TOYS.length];
}

/** Night Shift keeps its own high scores, apart from Lantern Catch's. */
export function nightScoreKey(lessonId: string): string {
  return `night:${lessonId}`;
}

/** Name and look of each way to learn. */
export const LEARN_MODES: { id: LearnMode; icon: string; label: string }[] = [
  { id: 'qa', icon: '📝', label: 'Questions' },
  { id: 'game', icon: '🏮', label: 'Lanterns' },
  { id: 'night', icon: '🔦', label: 'Night Shift' },
];

export function learnModeIcon(mode: LearnMode): string {
  return LEARN_MODES.find((m) => m.id === mode)?.icon ?? '📝';
}

/** Where a lesson is played in each mode. */
export function playPath(mode: LearnMode, id: string): `/lesson/${string}` | `/game/${string}` | `/night/${string}` {
  return mode === 'game' ? `/game/${id}` : mode === 'night' ? `/night/${id}` : `/lesson/${id}`;
}
