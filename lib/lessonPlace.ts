import { Exercise, SpeechStyle } from '@/lib/types';

/** An answered (or skipped) question, kept so she can look back at it. */
export interface Step {
  exercise: Exercise;
  correct: boolean;
  correction?: string;
  given?: string;
  /** Skipped and not answered yet. She can go back and answer it. */
  skipped?: boolean;
}

/**
 * Everything about a lesson in progress. Saved after every answer, so leaving the
 * lesson (or the app closing) picks up at the same question next time.
 */
export interface LessonPlace {
  /** The planned questions, kept so a resumed lesson asks the same ones. */
  exercises: Exercise[];
  score: number;
  queue: Exercise[];
  index: number;
  history: Step[];
  /** First attempt per question (requeued copies share the base id). */
  firstTry: Record<string, boolean>;
  mistakes: number;
  /** Base ids of questions skipped and not answered since. */
  skipped: string[];
  /** Every question has been seen, but some skipped ones are still unanswered. */
  atEnd: boolean;
  /** Time spent before this sitting, for the lesson clock. */
  elapsedMs: number;
  /** The style its questions are in; missing means casual (saved before styles existed). */
  style?: SpeechStyle;
}

export function newPlace(exercises: Exercise[], score: number, style: SpeechStyle = 'casual'): LessonPlace {
  return {
    exercises,
    score,
    queue: exercises,
    index: 0,
    history: [],
    firstTry: {},
    mistakes: 0,
    skipped: [],
    atEnd: false,
    elapsedMs: 0,
    style,
  };
}

export const baseIdOf = (exercise: Exercise) => exercise.id.split('~')[0];

function record(place: LessonPlace, exercise: Exercise, correct: boolean): LessonPlace {
  const baseId = baseIdOf(exercise);
  const firstTry = baseId in place.firstTry ? place.firstTry : { ...place.firstTry, [baseId]: correct };
  if (correct) return { ...place, firstTry };
  // Wrong answers come back at the end of the lesson.
  return {
    ...place,
    firstTry,
    mistakes: place.mistakes + 1,
    queue: [...place.queue, { ...exercise, id: `${baseId}~${place.queue.length}` }],
  };
}

/** Answers the current question. The feedback sheet then shows; `advance` moves on. */
export function answerCurrent(place: LessonPlace, correct: boolean, correction?: string, given?: string): LessonPlace {
  const exercise = place.queue[place.index];
  const next = record(place, exercise, correct);
  return { ...next, history: [...next.history, { exercise, correct, correction, given }] };
}

/** Answers a question skipped earlier, found by looking back. */
export function answerSkipped(
  place: LessonPlace,
  historyIndex: number,
  correct: boolean,
  correction?: string,
  given?: string,
): LessonPlace {
  const step = place.history[historyIndex];
  if (!step?.skipped) return place;
  const baseId = baseIdOf(step.exercise);
  const next = record(place, step.exercise, correct);
  return {
    ...next,
    skipped: next.skipped.filter((id) => id !== baseId),
    history: next.history.map((h, i) => (i === historyIndex ? { exercise: h.exercise, correct, correction, given } : h)),
  };
}

/** Moves to the next question; past the last one, `atEnd` is set while skipped questions remain. */
export function advance(place: LessonPlace): LessonPlace {
  if (place.index + 1 < place.queue.length) return { ...place, index: place.index + 1, atEnd: false };
  return { ...place, atEnd: true };
}

/** Skips the current question and moves on. */
export function skipCurrent(place: LessonPlace): LessonPlace {
  const exercise = place.queue[place.index];
  const baseId = baseIdOf(exercise);
  return advance({
    ...place,
    history: [...place.history, { exercise, correct: false, skipped: true }],
    skipped: place.skipped.includes(baseId) ? place.skipped : [...place.skipped, baseId],
  });
}

/** Every question answered (or she chose to finish with skips left). */
export function isFinished(place: LessonPlace): boolean {
  return place.atEnd && place.skipped.length === 0;
}

export function correctCount(place: LessonPlace): number {
  return Object.values(place.firstTry).filter(Boolean).length;
}

export function firstSkippedStep(place: LessonPlace): number {
  return place.history.findIndex((h) => h.skipped);
}
