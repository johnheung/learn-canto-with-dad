import React from 'react';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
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

describe('Skip in a lesson', () => {
  beforeEach(() => {
    clearAllMockStorages();
    mockReplace.mockClear();
  });

  it('moves on without answering, and the lesson ends not passed', async () => {
    await saveState({ ...initialState(0), onboarded: true });
    render(
      <ProgressProvider>
        <Probe />
        <LessonScreen />
      </ProgressProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('skip')).toBeTruthy());
    fireEvent.press(screen.getByTestId('skip'));
    expect(screen.getByTestId('skip-warning')).toHaveTextContent("1 skipped · this lesson won't pass");
    for (let i = 0; i < 30 && mockReplace.mock.calls.length === 0; i++) {
      await act(async () => fireEvent.press(screen.getByTestId('skip')));
    }
    expect(mockReplace).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/lesson/complete', params: expect.objectContaining({ passed: '0' }) }),
    );
    expect(isLessonSkipped(latest!, 'u1-l1')).toBe(true);
  });
});
