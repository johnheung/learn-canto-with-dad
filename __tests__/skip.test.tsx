import React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { clearAllMockStorages } from '@react-native-async-storage/async-storage/jest';
import LessonScreen from '@/app/lesson/[id]';
import { ProgressProvider, useProgress } from '@/lib/context/ProgressContext';
import { initialState, isLessonSkipped } from '@/lib/progress';
import { saveState } from '@/lib/storage';
import { ProgressState } from '@/lib/types';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { replace: (...a: unknown[]) => mockReplace(...a), back: jest.fn(), canGoBack: () => true, push: jest.fn(), navigate: jest.fn() },
  useLocalSearchParams: () => ({ id: 'u1-l1' }),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest'),
);
jest.mock('react-native-keyboard-controller', () => jest.requireActual('react-native-keyboard-controller/jest'));
jest.mock('@/lib/speech', () => ({ speak: jest.fn(), detectCantoneseVoice: jest.fn(async () => null) }));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));

let latest: ProgressState | undefined;
function Probe() {
  latest = useProgress().state;
  return null;
}

function renderLesson() {
  return render(
    <ProgressProvider>
      <Probe />
      <LessonScreen />
    </ProgressProvider>,
  );
}

async function pressAsync(testID: string) {
  await act(async () => fireEvent.press(screen.getByTestId(testID)));
}

describe('Skip in a lesson', () => {
  beforeEach(async () => {
    clearAllMockStorages();
    mockReplace.mockClear();
    await saveState({ ...initialState(0), onboarded: true });
  });

  it('skipping everything ends with a prompt; finishing anyway means not passed', async () => {
    renderLesson();
    await waitFor(() => expect(screen.getByTestId('skip')).toBeTruthy());
    await pressAsync('skip');
    expect(screen.getByTestId('skip-warning')).toHaveTextContent('1 skipped · tap ← to go back and answer it');
    for (let i = 0; i < 30 && !screen.queryByTestId('skipped-left'); i++) await pressAsync('skip');
    expect(screen.getByTestId('skipped-left')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    await pressAsync('finish-anyway');
    expect(mockReplace).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/lesson/complete', params: expect.objectContaining({ passed: '0' }) }),
    );
    expect(isLessonSkipped(latest!, 'u1-l1')).toBe(true);
    expect(latest!.lessonPlaces['u1-l1']).toBeUndefined();
  });

  it('a skipped question can be answered by going back', async () => {
    renderLesson();
    await waitFor(() => expect(latest!.onboarded).toBe(true));
    await waitFor(() => expect(screen.getByTestId('skip')).toBeTruthy());
    await pressAsync('skip');
    const place = latest!.lessonPlaces['u1-l1'];
    const skipped = place.history[0].exercise;
    expect(skipped.kind).toBe('mc-meaning'); // new words are introduced first
    await pressAsync('back');
    const review = within(screen.getByTestId('review-question'));
    const ex = skipped as Extract<typeof skipped, { kind: 'mc-meaning' }>;
    await act(async () => fireEvent.press(review.getByTestId(`option-${ex.options.indexOf(ex.answer)}`)));
    await act(async () => fireEvent.press(review.getByTestId('check')));
    expect(screen.getByTestId('feedback')).toBeTruthy();
    await pressAsync('continue');
    expect(screen.queryByTestId('skip-warning')).toBeNull();
    const after = latest!.lessonPlaces['u1-l1'];
    expect(after.skipped).toEqual([]);
    expect(after.history[0]).toMatchObject({ correct: true });
    expect(after.index).toBe(1);
  });

  it('leaving keeps her place, and the lesson continues from there', async () => {
    const first = renderLesson();
    await waitFor(() => expect(screen.getByTestId('skip')).toBeTruthy());
    await pressAsync('skip');
    await pressAsync('skip');
    const saved = latest!.lessonPlaces['u1-l1'];
    expect(saved.index).toBe(2);
    await act(async () => {});
    first.unmount();

    latest = undefined;
    renderLesson();
    await waitFor(() => expect(latest?.onboarded).toBe(true));
    await act(async () => {});
    await waitFor(() => expect(screen.getByTestId('skip-warning')).toHaveTextContent(/^2 skipped/));
    expect(latest!.lessonPlaces['u1-l1'].queue.map((e) => e.id)).toEqual(saved.queue.map((e) => e.id));
    expect(screen.getByTestId('lesson-clock')).toBeTruthy();
  });
});
