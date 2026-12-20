import { describe, expect, it } from '@jest/globals';
import { clockText } from '@/components/LessonClock';
import { advance, answerCurrent, answerSkipped, correctCount, isFinished, newPlace, skipCurrent } from '@/lib/lessonPlace';
import { Exercise } from '@/lib/types';

const ex = (id: string) => ({ id, kind: 'mc-meaning', wordIds: [], options: [], answer: 'x' }) as unknown as Exercise;

describe('lesson place', () => {
  it('a skipped question answered wrong later comes back, then the lesson can finish', () => {
    let p = newPlace([ex('a'), ex('b')], 0);
    p = skipCurrent(p); // skip a
    p = advance(answerCurrent(p, true)); // b right, now at the end with a still skipped
    expect(p.atEnd).toBe(true);
    expect(isFinished(p)).toBe(false);

    p = answerSkipped(p, 0, false); // a answered wrong: a retry is queued
    expect(p.skipped).toEqual([]);
    p = advance(p);
    expect(p.atEnd).toBe(false);
    expect(p.queue[p.index].id).toBe('a~2');

    p = advance(answerCurrent(p, true));
    expect(isFinished(p)).toBe(true);
    expect(correctCount(p)).toBe(1); // a's first real attempt was wrong
  });

  it('a skipped question answered right counts as right', () => {
    let p = skipCurrent(newPlace([ex('a'), ex('b')], 0));
    p = answerSkipped(p, 0, true);
    p = advance(answerCurrent(p, true));
    expect(isFinished(p)).toBe(true);
    expect(correctCount(p)).toBe(2);
  });
});

describe('lesson clock', () => {
  it('shows minutes and seconds', () => {
    expect(clockText(0)).toBe('0:00');
    expect(clockText(65_400)).toBe('1:05');
    expect(clockText(3_725_000)).toBe('1:02:05');
  });
});
