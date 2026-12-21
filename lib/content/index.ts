import { Lesson, Sentence, SpeechStyle, Unit, Word } from '@/lib/types';
import { units } from '@/lib/content/course';
import { toFormal } from '@/lib/content/formal';

export { units };

const wordsIn = (us: Unit[]): Word[] => us.flatMap((u) => u.lessons.flatMap((l) => l.words));
const sentencesIn = (us: Unit[]): Sentence[] => us.flatMap((u) => u.lessons.flatMap((l) => l.sentences));

function buildCourse(us: Unit[]) {
  const words = wordsIn(us);
  return { units: us, words, sentences: sentencesIn(us), byId: new Map(words.map((w) => [w.id, w])) };
}

/** The whole course in each speech style. Unit, lesson and word ids are the same in both. */
export const courses: Record<SpeechStyle, ReturnType<typeof buildCourse>> = {
  casual: buildCourse(units),
  formal: buildCourse(toFormal(units)),
};

export const allWords: Word[] = courses.casual.words;
export const allSentences: Sentence[] = courses.casual.sentences;

const wordUnitIndex = new Map<string, number>();
units.forEach((u) => u.lessons.forEach((l) => l.words.forEach((w) => wordUnitIndex.set(w.id, u.index))));

export function getWord(id: string, style: SpeechStyle = 'casual'): Word | undefined {
  return courses[style].byId.get(id);
}

export function unitIndexOfWord(id: string): number {
  return wordUnitIndex.get(id) ?? 0;
}

export function checkpointId(unit: Unit): string {
  return `${unit.id}-checkpoint`;
}

export type LessonRef =
  | { kind: 'lesson'; unit: Unit; lesson: Lesson; lessonIndex: number }
  | { kind: 'checkpoint'; unit: Unit }
  | { kind: 'practice' };

export function resolveLesson(id: string, style: SpeechStyle = 'casual'): LessonRef | undefined {
  if (id === 'practice') return { kind: 'practice' };
  for (const unit of courses[style].units) {
    if (id === checkpointId(unit)) return { kind: 'checkpoint', unit };
    const lessonIndex = unit.lessons.findIndex((l) => l.id === id);
    if (lessonIndex >= 0) return { kind: 'lesson', unit, lesson: unit.lessons[lessonIndex], lessonIndex };
  }
  return undefined;
}

/** Words and sentences from every lesson before the given position. */
export function contentBefore(
  unitIndex: number,
  lessonIndex: number,
  style: SpeechStyle = 'casual',
): { words: Word[]; sentences: Sentence[] } {
  const words: Word[] = [];
  const sentences: Sentence[] = [];
  for (const unit of courses[style].units) {
    unit.lessons.forEach((l, i) => {
      if (unit.index < unitIndex || (unit.index === unitIndex && i < lessonIndex)) {
        words.push(...l.words);
        sentences.push(...l.sentences);
      }
    });
  }
  return { words, sentences };
}
