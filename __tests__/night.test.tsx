import React from 'react';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Animated, AppState } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { clearAllMockStorages } from '@react-native-async-storage/async-storage/jest';
import NightScreen from '@/app/night/[id]';
import { ProgressProvider, useProgress } from '@/lib/context/ProgressContext';
import { allWords, courses, resolveLesson, units } from '@/lib/content';
import { seededRng } from '@/lib/engine/random';
import { buildWaves, planGame } from '@/lib/game';
import { approachMs, briefingWords, canSpend, clockLabel, emptyHallway, nightScoreKey, playPath, powerBonus } from '@/lib/night';
import { initialState } from '@/lib/progress';
import { ProgressState } from '@/lib/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest'),
);
jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: async () => [{ language: 'yue-HK', identifier: 'yue' }],
  speak: jest.fn(),
  stop: jest.fn(),
}));
jest.mock('@/lib/nightSounds', () => ({ useNightSounds: () => () => {} }));
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { replace: (...a: unknown[]) => mockReplace(...a), canGoBack: () => false, back: () => {} },
  useLocalSearchParams: () => ({ id: 'u1-l1' }),
}));

/** Animations that take their real duration on Jest's clock; the preset's finish at once. */
function useTimedAnimations() {
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let done: Animated.EndCallback | undefined;
    const finish = (finished: boolean) => {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      done?.({ finished });
    };
    return {
      start: (callback?: Animated.EndCallback) => {
        done = callback;
        timer = setTimeout(() => finish(true), config.duration ?? 500);
      },
      stop: () => finish(false),
      reset: () => finish(false),
    } as Animated.CompositeAnimation;
  });
  jest.spyOn(Animated, 'loop').mockImplementation(() => ({ start() {}, stop() {}, reset() {} }) as unknown as Animated.CompositeAnimation);
}

describe('Night Shift rules', () => {
  const words = units[2].lessons[0].words;

  it('runs the clock from 12 AM to 6 AM', () => {
    expect(clockLabel(0, 12)).toBe('12 AM');
    expect(clockLabel(2, 12)).toBe('1 AM');
    expect(clockLabel(11, 12)).toBe('5 AM');
    expect(clockLabel(12, 12)).toBe('6 AM');
  });

  it('gets quicker, but always leaves time to listen', () => {
    expect(approachMs(0, 5)).toBeLessThan(approachMs(0, 0));
    expect(approachMs(6, 0)).toBeLessThan(approachMs(0, 0));
    expect(approachMs(10, 30)).toBe(5000);
  });

  it('asking for help never uses the last of the power', () => {
    expect(canSpend(4, 4)).toBe(false);
    expect(canSpend(5, 4)).toBe(true);
    expect(powerBonus(100)).toBe(500);
  });

  it('the camera only rules out wrong doors that are still open', () => {
    const [visit] = buildWaves(words, allWords, 0, seededRng(1));
    const right = visit.options.findIndex((o) => o.id === visit.target.id);
    const ruledOut: number[] = [];
    for (let i = 0; i < visit.options.length - 1; i++) {
      const lane = emptyHallway(visit, ruledOut, seededRng(i))!;
      expect(lane).not.toBe(right);
      expect(ruledOut).not.toContain(lane);
      ruledOut.push(lane);
    }
    expect(emptyHallway(visit, ruledOut, seededRng(9))).toBeNull();
  });

  it('briefs every word of the lesson once', () => {
    const ref = resolveLesson('u1-l1')!;
    const plan = planGame(initialState(0), ref, seededRng(1), 0);
    const ids = briefingWords(plan.waves).map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
    if (ref.kind === 'lesson') expect(ids).toEqual(expect.arrayContaining(ref.lesson.words.map((w) => w.id)));
  });

  it('opens each mode on its own screen', () => {
    expect(playPath('qa', 'x')).toBe('/lesson/x');
    expect(playPath('game', 'x')).toBe('/game/x');
    expect(playPath('night', 'x')).toBe('/night/x');
  });
});

describe('Night Shift screen', () => {
  let saved: ProgressState;
  function Spy() {
    saved = useProgress().state;
    return null;
  }

  beforeEach(async () => {
    jest.useFakeTimers();
    useTimedAnimations();
    jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove() {} } as ReturnType<typeof AppState.addEventListener>);
    clearAllMockStorages();
    mockReplace.mockClear();
    jest.mocked(Speech.speak).mockClear();
    render(
      <ProgressProvider>
        <Spy />
        <NightScreen />
      </ProgressProvider>,
    );
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100);
    });
    fireEvent.press(screen.getByTestId('start-shift'));
    // The door area is measured before the first toy sets off.
    const area = screen.UNSAFE_root.findAll((n: { props: Record<string, unknown>; type: unknown }) => typeof n.props.onLayout === 'function' && typeof n.type === 'string')[0];
    fireEvent(area, 'layout', { nativeEvent: { layout: { width: 340, height: 420 } } });
  });
  afterEach(() => {
    screen.unmount();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const wait = (ms: number) =>
    act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });
  /** The spoken word's meaning, matched against each door's sign. */
  const target = () => {
    const hanzi = jest.mocked(Speech.speak).mock.calls.at(-1)![0];
    return courses.casual.words.find((w) => w.hanzi === hanzi)!;
  };
  const doors = () => screen.getAllByTestId(/^door-\d$/);
  const isRight = (d: ReturnType<typeof doors>[number]) => d.props.accessibilityLabel === `Shut the door: ${target().english}`;

  it('hides the word until the camera is used, which costs power', () => {
    const { jyutping } = target();
    expect(screen.queryByText(jyutping)).toBeNull();
    fireEvent.press(screen.getByTestId('camera'));
    expect(screen.getByText(jyutping)).toBeTruthy();
    expect(screen.getByTestId('power')).toHaveTextContent('🔋 96%');
    expect(screen.getByText('📷 nobody')).toBeTruthy();
  });

  it('shutting every right door reaches 6 AM and passes the lesson', async () => {
    for (let i = 0; i < 40 && !screen.queryByTestId('morning'); i++) {
      const right = doors().find(isRight);
      if (right) fireEvent.press(right);
      await wait(1400);
    }
    expect(screen.getByTestId('morning')).toBeTruthy();
    await wait(2000);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace.mock.calls[0][0]).toMatchObject({ pathname: '/lesson/complete', params: { game: 'night', passed: '1', stars: '3', accuracy: '100' } });
    expect(saved.lessons['u1-l1'].crowns).toBeGreaterThan(0);
    expect(saved.gameBest[nightScoreKey('u1-l1')]).toBeGreaterThan(0);
    expect(saved.gameBest['u1-l1']).toBeUndefined();
    expect(saved.sessions.at(-1)).toMatchObject({ mode: 'night', completed: true });
  });

  it('three toys getting in ends the night with no stars', async () => {
    const before = saved.totals.stars;
    for (let i = 0; i < 60 && !mockReplace.mock.calls.length; i++) await wait(1000);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace.mock.calls[0][0]).toMatchObject({ params: { game: 'night', lost: 'dumplings', gameOver: '1' } });
    expect(saved.totals.stars).toBe(before);
    expect(saved.sessions.at(-1)).toMatchObject({ mode: 'night', completed: false });
  });

  it('the toys wait while the app is in the background', async () => {
    const change = (s: string) =>
      act(() => {
        for (const [event, listener] of jest.mocked(AppState.addEventListener).mock.calls) {
          if (event === 'change') (listener as (s: string) => void)(s);
        }
      });
    await wait(2000);
    change('background');
    await wait(60000);
    expect(screen.getByTestId('dumplings')).toHaveTextContent('🥟🥟🥟');
    change('active');
    await wait(11000);
    expect(screen.getByTestId('boo')).toBeTruthy();
  });

  it('a wrong door uses power but not a dumpling', () => {
    fireEvent.press(doors().find((d) => !isRight(d))!);
    expect(screen.getByTestId('power')).toHaveTextContent('🔋 92%');
    expect(screen.getByTestId('dumplings')).toHaveTextContent('🥟🥟🥟');
    expect(screen.getByText('Nobody there')).toBeTruthy();
  });
});
