import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/lib/theme';

/** "3:07": minutes and seconds, or "1:02:07" past an hour. */
export function clockText(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** A small running clock of how long the current lesson or game has been going. */
export function LessonClock({ elapsedMs }: { elapsedMs: () => number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <View style={styles.row} testID="lesson-clock" accessibilityLabel="Time in this lesson">
      <Ionicons name="time-outline" size={15} color={theme.colors.textMuted} />
      <Text style={styles.text}>{clockText(elapsedMs())}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  text: {
    color: theme.colors.textMuted,
    fontWeight: '700',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
});
