import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useProgress } from '@/lib/context/ProgressContext';
import { tapHaptic } from '@/lib/ui';
import { theme } from '@/lib/theme';

/** Turns writing questions (typing Jyutping, building Cantonese sentences) on or off. */
export function WritingToggle() {
  const { state, updateSettings } = useProgress();
  const on = state.settings.writing;
  return (
    <Pressable
      testID="writing-toggle"
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Writing questions"
      onPress={() => {
        tapHaptic();
        updateSettings({ writing: !on });
      }}
      style={[styles.pill, on && styles.pillOn]}
    >
      <Text style={[styles.label, on && styles.labelOn]}>✍️ Writing questions: {on ? 'On' : 'Off'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'center',
    marginTop: theme.spacing(2),
    paddingVertical: theme.spacing(1.5),
    paddingHorizontal: theme.spacing(4),
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  pillOn: {
    borderColor: theme.colors.primary,
  },
  label: {
    color: theme.colors.textMuted,
    fontWeight: '700',
    fontSize: 14,
  },
  labelOn: {
    color: theme.colors.primary,
  },
});
