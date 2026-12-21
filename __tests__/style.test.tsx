import React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { clearAllMockStorages } from '@react-native-async-storage/async-storage/jest';
import { StyleToggle } from '@/components/LessonToggles';
import { courses, getWord, resolveLesson } from '@/lib/content';
import { formalSentenceIds, formalWordIds } from '@/lib/content/formal';
import { ProgressProvider, useProgress } from '@/lib/context/ProgressContext';
import { confusable, sentenceHasWord } from '@/lib/engine/generateLesson';
import { englishAnswers, syllables, toneOf } from '@/lib/engine/grading';
import { planLesson } from '@/lib/engine/plan';
import { seededRng } from '@/lib/engine/random';
import { planGame } from '@/lib/game';
import { newPlace } from '@/lib/lessonPlace';
import { initialState, isNewWord, recordAnswer, savedPlace } from '@/lib/progress';
import { loadState } from '@/lib/storage';
import { Exercise, ProgressState, SpeechStyle } from '@/lib/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest'),
);
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}) }));

const { casual, formal } = courses;

function stateIn(style: SpeechStyle, patch: Partial<ProgressState> = {}): ProgressState {
  const s = initialState(0);
  return { ...s, ...patch, settings: { ...s.settings, level: 'advanced', style } };
}

describe('formal course content', () => {
  it('only lists words and sentences that are in the course', () => {
    const words = new Set(casual.words.map((w) => w.id));
    const sentences = new Set(casual.sentences.map((s) => s.id));
    expect(formalWordIds.filter((id) => !words.has(id))).toEqual([]);
    expect(formalSentenceIds.filter((id) => !sentences.has(id))).toEqual([]);
  });

  it('keeps ids, and has valid Jyutping with one syllable per character', () => {
    expect(formal.words.map((w) => w.id)).toEqual(casual.words.map((w) => w.id));
    expect(new Set(formal.words.map((w) => w.hanzi)).size).toBe(formal.words.length);
    for (const t of [...formal.words, ...formal.sentences.flatMap((s) => s.tokens)]) {
      expect(syllables(t.jyutping)).toHaveLength([...t.hanzi].length);
      for (const s of syllables(t.jyutping)) expect(toneOf(s)).toBeDefined();
    }
  });

  it('leaves no casual word in a formal sentence', () => {
    // 個 is still right for one's own family.
    const replaced = new Set(formalWordIds.filter((id) => id !== '個'));
    const left = formal.sentences.filter((s) => s.tokens.some((t) => replaced.has(t.hanzi)));
    expect(left.map((s) => s.tokens.map((t) => t.hanzi).join(''))).toEqual([]);
  });

  it('gives a character the same reading in formal words and sentences', () => {
    const readings = new Map(formal.words.map((w) => [w.hanzi, w.jyutping]));
    readings.delete('呢'); // ne1 as a particle, ni1 for "this"
    for (const t of formal.sentences.flatMap((s) => s.tokens)) {
      if (readings.has(t.hanzi)) expect(t.jyutping).toBe(readings.get(t.hanzi));
    }
  });

  it('still practises the formal words in its lessons sentences', () => {
    const l = resolveLesson('u4-l1', 'formal');
    if (l?.kind !== 'lesson') throw new Error('no lesson');
    expect(l.lesson.sentences.some((s) => sentenceHasWord(s, getWord('媽媽', 'formal')!))).toBe(true);
  });
});

function hanziIn(ex: Exercise): string[] {
  if (ex.kind === 'match') return ex.pairs.map((p) => p.hanzi);
  if (ex.kind === 'build-en') return ex.sentence.tokens.map((t) => t.hanzi);
  if (ex.kind === 'build-yue') return ex.bank.map((t) => t.hanzi);
  const options = ex.kind === 'mc-cantonese' || ex.kind === 'listen' ? ex.options.map((o) => o.hanzi) : [];
  return [ex.word.hanzi, ...options];
}

describe('lessons follow the style', () => {
  const ids = casual.units.flatMap((u) => [...u.lessons.map((l) => l.id), `${u.id}-checkpoint`]);

  it.each(['casual', 'formal'] as const)('every %s lesson, unit test, practice and game uses only that style', (style) => {
    const learned = Object.fromEntries(casual.words.map((w) => [w.id, { box: 1, due: 0, seen: 1, correct: 1 }]));
    const state = stateIn(style, { words: learned, unlockedUnitIndex: 7 });
    const course = courses[style];
    const allowed = new Set([...course.words, ...course.sentences.flatMap((s) => s.tokens)].map((x) => x.hanzi));
    const english = new Set(course.words.map((w) => w.english));
    for (const id of [...ids, 'practice']) {
      const ref = resolveLesson(id, style)!;
      for (let seed = 1; seed <= 4; seed++) {
        const { exercises } = planLesson(state, ref, seededRng(seed), 1);
        expect(exercises.length).toBeGreaterThan(5);
        for (const ex of exercises) {
          for (const h of hanziIn(ex)) expect(allowed.has(h)).toBe(true);
          if (ex.kind === 'mc-meaning') {
            for (const o of ex.options) expect(english.has(o)).toBe(true);
            const accepted = new Set(englishAnswers(ex.word));
            expect(ex.options.filter((o) => englishAnswers({ english: o }).some((e) => accepted.has(e)))).toEqual([ex.answer]);
          }
          const group = ex.kind === 'mc-cantonese' || ex.kind === 'listen' ? ex.options : ex.kind === 'match' ? ex.pairs : [];
          group.forEach((a, i) => group.slice(i + 1).forEach((b) => expect(confusable(a, b)).toBe(false)));
        }
        for (const wave of planGame(state, ref, seededRng(seed), 1).waves) {
          for (const o of wave.options) expect(o).toBe(getWord(o.id, style));
        }
      }
    }
  });
});

describe('progress across styles', () => {
  it('introduces a formal word as new even when its casual version is known', () => {
    let s = recordAnswer(stateIn('casual'), ['爸爸', '老師'], true, 0);
    expect(isNewWord(s, '爸爸')).toBe(false);
    s = { ...s, settings: { ...s.settings, style: 'formal' } };
    expect(isNewWord(s, '爸爸')).toBe(true);
    expect(isNewWord(s, '老師')).toBe(false); // the same word in both styles
    s = recordAnswer(s, ['爸爸'], true, 0);
    expect(isNewWord(s, '爸爸')).toBe(false);
    expect(Object.keys(s.words)).toHaveLength(2);
  });

  it('counts words saved before styles existed as casual', () => {
    const words = { 爸爸: { box: 2, due: 0, seen: 2, correct: 2 } };
    expect(isNewWord(stateIn('casual', { words }), '爸爸')).toBe(false);
    expect(isNewWord(stateIn('formal', { words }), '爸爸')).toBe(true);
  });

  it('continues a part-done lesson only in the style it was started in', () => {
    const lessonPlaces = { 'u4-l1': newPlace([], 0, 'formal'), 'u1-l1': { ...newPlace([], 0), style: undefined } };
    expect(savedPlace(stateIn('formal', { lessonPlaces }), 'u4-l1')).toBeDefined();
    expect(savedPlace(stateIn('casual', { lessonPlaces }), 'u4-l1')).toBeUndefined();
    expect(savedPlace(stateIn('casual', { lessonPlaces }), 'u1-l1')).toBeDefined();
  });
});

describe('the toggle', () => {
  beforeEach(() => clearAllMockStorages());

  it('starts casual, switches to formal and is remembered', async () => {
    let loading = true;
    const Probe = () => {
      loading = useProgress().loading;
      return null;
    };
    render(
      <ProgressProvider>
        <Probe />
        <StyleToggle />
      </ProgressProvider>,
    );
    await waitFor(() => expect(loading).toBe(false));
    expect(screen.getByText('👋 Words: Casual')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByTestId('style-toggle')));
    expect(screen.getByText('🎩 Words: Formal')).toBeTruthy();
    expect((await loadState()).settings.style).toBe('formal');
  });
});
