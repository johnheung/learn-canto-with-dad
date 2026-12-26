import { useCallback, useMemo } from 'react';
import { AudioPlayer, useAudioPlayer } from 'expo-audio';

export type NightSound = 'slam' | 'boo' | 'buzz' | 'camera' | 'morning';

/** Night Shift's sound effects. Silent when `enabled` is false; a sound that can't play is skipped. */
export function useNightSounds(enabled: boolean): (sound: NightSound) => void {
  const slam = useAudioPlayer(require('@/assets/night/slam.wav'));
  const boo = useAudioPlayer(require('@/assets/night/boo.wav'));
  const buzz = useAudioPlayer(require('@/assets/night/buzz.wav'));
  const camera = useAudioPlayer(require('@/assets/night/camera.wav'));
  const morning = useAudioPlayer(require('@/assets/night/morning.wav'));
  const players = useMemo<Record<NightSound, AudioPlayer>>(
    () => ({ slam, boo, buzz, camera, morning }),
    [slam, boo, buzz, camera, morning],
  );

  return useCallback(
    (sound) => {
      if (!enabled) return;
      try {
        const player = players[sound];
        player.seekTo(0).catch(() => {});
        player.play();
      } catch {
        // The game is playable without effects.
      }
    },
    [enabled, players],
  );
}
