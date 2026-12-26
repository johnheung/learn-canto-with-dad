import React from 'react';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AppState } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { clearAllMockStorages } from '@react-native-async-storage/async-storage/jest';
import NightScreen from '@/app/night/[id]';
import { ProgressProvider, useProgress } from '@/lib/context/ProgressContext';
import { allWords, courses, resolveLesson, units } from '@/lib/content';
import { seededRng } from '@/lib/engine/random';
import { buildWaves, planGame } from '@/lib/game';
import { briefingWords, canSpend, clockLabel, LAST_CHANCE_MS, nightScoreKey, placeOf, playPath, powerBonus, ROOMS, ROUTES, sendToys, TOYS, visitMs } from '@/lib/night';
import { toyLook } from '@/components/night/toys';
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

describe('Night Shift rules', () => {
  const words = units[2].lessons[0].words;

  it('runs the clock from 12 AM to 6 AM', () => {
    expect(clockLabel(0, 12)).toBe('12 AM');
    expect(clockLabel(2, 12)).toBe('1 AM');
    expect(clockLabel(11, 12)).toBe('5 AM');
    expect(clockLabel(12, 12)).toBe('6 AM');
  });

  it('gets quicker, but always leaves time to check the cameras', () => {
    expect(visitMs(0, 5)).toBeLessThan(visitMs(0, 0));
    expect(visitMs(6, 0)).toBeLessThan(visitMs(0, 0));
    expect(visitMs(10, 30)).toBe(10000);
  });

  it('asking for help never uses the last of the power', () => {
    expect(canSpend(4, 4)).toBe(false);
    expect(canSpend(5, 4)).toBe(true);
    expect(powerBonus(100)).toBe(500);
  });

  it.each([0, 9])('sends a toy with each word by every way in, at difficulty %p', (score) => {
    for (const [i, visit] of buildWaves(words, allWords, score, seededRng(score)).entries()) {
      const toys = sendToys(visit, seededRng(i));
      expect(toys.map((t) => t.word)).toEqual(visit.options);
      expect(new Set(toys.map((t) => t.toy)).size).toBe(toys.length);
      expect(new Set(toys.map((t) => t.route)).size).toBe(3);
    }
  });

  it('toys go from the stage through both rooms on their way to the entrance', () => {
    const [toy] = sendToys(buildWaves(words, allWords, 0, seededRng(1))[0], seededRng(2));
    const seen = Array.from({ length: 101 }, (_, i) => placeOf(toy, i / 100)).filter((p, i, all) => p !== all[i - 1]);
    expect(seen).toEqual(['stage', ...ROUTES[toy.route], 'entrance']);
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

describe('Night Shift looks', () => {
  it('is scary unless turned off',  () => {
    expect(initialState(0).settings.scaryToys).toBe(true);
    for (const id of TOYS) {
      expect(toyLook(true).images[id]).toBeTruthy();
      expect(toyLook(true).names[id]).not.toBe(toyLook(false).names[id]);
    }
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
  /** The spoken word's meaning, as written on the toy's sign. */
  const target = () => {
    const hanzi = jest.mocked(Speech.speak).mock.calls.at(-1)![0];
    return courses.casual.words.find((w) => w.hanzi === hanzi)!;
  };
  /** Looks through the cameras for the toy with the word, as a player would. */
  const find = async () => {
    await wait(5000); // off the stage by now
    fireEvent.press(screen.getByTestId('cameras'));
    for (const room of ROOMS.filter((r) => r !== 'stage')) {
      fireEvent.press(screen.getByTestId(`cam-${room}`));
      if (screen.queryByText(target().english)) {
        const way = (Object.keys(ROUTES) as (keyof typeof ROUTES)[]).find((d) => ROUTES[d].includes(room))!;
        return way;
      }
    }
    throw new Error('The toy is not on any camera');
  };

  it('shows every toy on stage first, and each camera costs only its opening', async () => {
    fireEvent.press(screen.getByTestId('cameras'));
    expect(screen.getAllByTestId(/^toy-/)).toHaveLength(3);
    expect(screen.getByText(target().english)).toBeTruthy();
    fireEvent.press(screen.getByTestId('cam-kitchen'));
    expect(screen.getByText('Nobody here')).toBeTruthy();
    expect(screen.getByTestId('power')).toHaveTextContent('🔋 99%');
  });

  it('shows the word only when asked, for power', () => {
    const { jyutping } = target();
    expect(screen.queryByText(jyutping)).toBeNull();
    fireEvent.press(screen.getByTestId('show-word'));
    expect(screen.getByText(jyutping)).toBeTruthy();
    expect(screen.getByTestId('power')).toHaveTextContent('🔋 96%');
  });

  it('finding and stopping every toy reaches 6 AM and passes the lesson', async () => {
    const used = new Set<string>();
    for (let i = 0; i < 20 && !screen.queryByTestId('morning'); i++) {
      const way = await find();
      used.add(way);
      fireEvent.press(screen.getByTestId(`defend-${way}`));
      expect(screen.getByText(/^You stopped/)).toBeTruthy();
      await wait(1600);
    }
    expect(used.size).toBeGreaterThan(1);
    expect(screen.getByTestId('morning')).toBeTruthy();
    await wait(2000);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(mockReplace.mock.calls[0][0]).toMatchObject({ pathname: '/lesson/complete', params: { game: 'night', passed: '1', stars: '3', accuracy: '100' } });
    expect(saved.lessons['u1-l1'].crowns).toBeGreaterThan(0);
    expect(saved.gameBest[nightScoreKey('u1-l1')]).toBeGreaterThan(0);
    expect(saved.gameBest['u1-l1']).toBeUndefined();
    expect(saved.sessions.at(-1)).toMatchObject({ mode: 'night', completed: true });
  });

  it('a toy that gets in can be fooled with the mask, saving the dumpling', async () => {
    await wait(visitMs(0, 0));
    expect(screen.getByText('😱 Quick! Mask on!')).toBeTruthy();
    fireEvent.press(screen.getByTestId('defend-left')); // too late for doors
    fireEvent.press(screen.getByTestId('defend-mask'));
    expect(screen.getByTestId('dumplings')).toHaveTextContent('🥟🥟🥟');
    expect(screen.getByTestId('power')).toHaveTextContent('🔋 85%');
    await wait(LAST_CHANCE_MS);
    expect(screen.queryByTestId('boo')).toBeNull();
    expect(screen.getByTestId('dumplings')).toHaveTextContent('🥟🥟🥟');
  });

  it('relying on the mask alone runs out of power', async () => {
    for (let i = 0; i < 400 && !mockReplace.mock.calls.length; i++) {
      if (screen.queryByText('😱 Quick! Mask on!')) fireEvent.press(screen.getByTestId('defend-mask'));
      await wait(1000);
    }
    expect(mockReplace.mock.calls[0][0]).toMatchObject({ params: { lost: 'power', gameOver: '1' } });
  });

  it('three toys not stopped ends the night with no stars', async () => {
    const before = saved.totals.stars;
    for (let i = 0; i < 120 && !mockReplace.mock.calls.length; i++) await wait(1000);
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
    expect(screen.queryByText('😱 Quick! Mask on!')).toBeNull();
    change('active');
    await wait(visitMs(0, 0) - 2000);
    expect(screen.getByText('😱 Quick! Mask on!')).toBeTruthy();
  });

  it('a wrong guess uses power but not a dumpling, and can be put right', async () => {
    const way = await find();
    const wrong = way === 'left' ? 'right' : 'left';
    fireEvent.press(screen.getByTestId(`defend-${wrong}`));
    expect(screen.getByTestId('power')).toHaveTextContent('🔋 91%');
    expect(screen.getByTestId('dumplings')).toHaveTextContent('🥟🥟🥟');
    fireEvent.press(screen.getByTestId(`defend-${way}`));
    expect(screen.getByText(/^You stopped/)).toBeTruthy();
  });
});
