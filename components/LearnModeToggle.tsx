import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useProgress } from '@/lib/context/ProgressContext';
import { LEARN_MODES } from '@/lib/night';
import { tapHaptic } from '@/lib/ui';
import { theme } from '@/lib/theme';

/** Switches how lessons are played. Stars from all of them count towards the same rewards. */
export function LearnModeToggle() {
  const { state, updateSettings } = useProgress();
  const mode = state.settings.learnMode;
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {LEARN_MODES.map((m) => (
        <Pressable
          key={m.id}
          testID={`mode-${m.id}`}
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === m.id }}
          onPress={() => {
            tapHaptic();
            updateSettings({ learnMode: m.id });
          }}
          style={[styles.option, mode === m.id && styles.active]}
        >
          <Text style={[styles.label, mode === m.id && styles.activeLabel]} numberOfLines={1} adjustsFontSizeToFit>
            {m.icon} {m.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: 4,
    gap: 4,
  },
  option: {
    flex: 1,
    paddingVertical: theme.spacing(2.5),
    borderRadius: theme.radius.sm,
    alignItems: 'center',
  },
  active: {
    backgroundColor: theme.colors.primary,
  },
  label: {
    color: theme.colors.textMuted,
    fontWeight: '800',
    fontSize: 13,
  },
  activeLabel: {
    color: '#FFFFFF',
  },
});
