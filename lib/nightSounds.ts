import { useCallback, useMemo } from 'react';
import { AudioPlayer, useAudioPlayer } from 'expo-audio';

export type NightSound = 'slam' | 'boo' | 'buzz' | 'camera' | 'morning' | 'mask' | 'steps' | 'phew' | 'scare' | 'musicbox';

/** Night Shift's sound effects. Silent when `enabled` is false; a sound that can't play is skipped. */
export function useNightSounds(enabled: boolean): (sound: NightSound) => void {
  const slam = useAudioPlayer(require('@/assets/night/slam.wav'));
  const boo = useAudioPlayer(require('@/assets/night/boo.wav'));
  const buzz = useAudioPlayer(require('@/assets/night/buzz.wav'));
  const camera = useAudioPlayer(require('@/assets/night/camera.wav'));
  const morning = useAudioPlayer(require('@/assets/night/morning.wav'));
  const mask = useAudioPlayer(require('@/assets/night/mask.wav'));
  const steps = useAudioPlayer(require('@/assets/night/steps.wav'));
  const phew = useAudioPlayer(require('@/assets/night/phew.wav'));
  const scare = useAudioPlayer(require('@/assets/night/scare.wav'));
  const musicbox = useAudioPlayer(require('@/assets/night/musicbox.wav'));
  const players = useMemo<Record<NightSound, AudioPlayer>>(
    () => ({ slam, boo, buzz, camera, morning, mask, steps, phew, scare, musicbox }),
    [slam, boo, buzz, camera, morning, mask, steps, phew, scare, musicbox],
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
