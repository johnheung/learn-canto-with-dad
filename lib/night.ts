import { Wave } from '@/lib/game';
import { LearnMode, Word } from '@/lib/types';
import { Rng, shuffle } from '@/lib/engine/random';

// Night Shift: wind-up toys are after the dumplings. Hear a word, find the toy carrying its
// meaning on the cameras, see which way it's coming, and stop it: left door, right door, or
// the mask for the vent. Words and rounds come from planGame (lib/game.ts), shared with Lantern Catch.

export const DUMPLINGS = 3;
export const FULL_POWER = 100;
/** Power used by each action. Listening, cameras and hints never use the last of it. */
export const POWER_COST = { camera: 1, listen: 2, showWord: 4, wrong: 8, lastChance: 15 };
/** After a toy gets into the office, how long there is to put the mask on. */
export const LAST_CHANCE_MS = 3500;
const POWER_BONUS = 5;

export type RoomId = 'stage' | 'dining' | 'store' | 'kitchen' | 'lefthall' | 'vent' | 'righthall';
/** The way into the office, and so what stops the toy. */
export type Defence = 'left' | 'mask' | 'right';
export const DEFENCES: Defence[] = ['left', 'mask', 'right'];

export const ROOM_NAMES: Record<RoomId, string> = {
  stage: 'Stage',
  dining: 'Dining Room',
  store: 'Storeroom',
  kitchen: 'Kitchen',
  lefthall: 'Left Hall',
  vent: 'Vent',
  righthall: 'Right Hall',
};

/** Rooms on the way to each entrance, far then near. */
export const ROUTES: Record<Defence, [RoomId, RoomId]> = {
  left: ['dining', 'lefthall'],
  mask: ['store', 'vent'],
  right: ['kitchen', 'righthall'],
};

/** Camera numbers, in map order. */
export const ROOMS: RoomId[] = ['stage', 'dining', 'store', 'kitchen', 'lefthall', 'vent', 'righthall'];

export type ToyId = 'bun' | 'teapot' | 'siumai' | 'steamer';
export const TOYS: ToyId[] = ['bun', 'teapot', 'siumai', 'steamer'];

export type NightLoss = 'dumplings' | 'power';

/** A toy out tonight, carrying one of the words. */
export interface Prowler {
  toy: ToyId;
  word: Word;
  route: Defence;
  /** When it leaves the stage, reaches the near room, and reaches the entrance: 0–1 of the visit. */
  leaves: number;
  near: number;
  arrives: number;
}

export type Place = RoomId | 'entrance';

/**
 * Sends out a toy for each word. The first three each take a different way in, so every way
 * has a toy and the eyes at the entrances give nothing away.
 */
export function sendToys(visit: Wave, rng: Rng): Prowler[] {
  const toys = shuffle(TOYS, rng);
  const routes = shuffle(DEFENCES, rng);
  return visit.options.map((word, i) => ({
    toy: toys[i % toys.length],
    word,
    route: routes[i % routes.length],
    leaves: 0.12 + rng() * 0.08,
    near: 0.45 + rng() * 0.1,
    arrives: 0.8 + rng() * 0.08,
  }));
}

/** Where a toy is, `progress` (0–1) of the way through the visit. */
export function placeOf(toy: Prowler, progress: number): Place {
  if (progress < toy.leaves) return 'stage';
  if (progress < toy.near) return ROUTES[toy.route][0];
  if (progress < toy.arrives) return ROUTES[toy.route][1];
  return 'entrance';
}

/** How long before the toy is in the office: long enough to look through the cameras. */
export function visitMs(score: number, visitIndex: number): number {
  return Math.round(Math.max(10000, 22000 - score * 900 - visitIndex * 300));
}

/** The clock on the wall: 12 AM at the start, 6 AM once every visit is over. */
export function clockLabel(visitsDone: number, visits: number): string {
  const hour = visits === 0 ? 0 : Math.min(6, Math.floor((visitsDone / visits) * 6));
  return `${hour === 0 ? 12 : hour} AM`;
}

/** Looking and asking for help never use the last of the power, so they can't end the night. */
export function canSpend(power: number, cost: number): boolean {
  return power > cost;
}

/** Points for leftover power, added at 6 AM. */
export function powerBonus(power: number): number {
  return Math.max(0, power) * POWER_BONUS;
}

/** Tonight's words, once each, for the briefing before the shift. */
export function briefingWords(visits: Wave[]): Word[] {
  return [...new Map(visits.map((v) => [v.target.id, v.target])).values()];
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
