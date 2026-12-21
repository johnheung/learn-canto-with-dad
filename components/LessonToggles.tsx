import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useProgress } from '@/lib/context/ProgressContext';
import { Settings } from '@/lib/types';
import { tapHaptic } from '@/lib/ui';
import { theme } from '@/lib/theme';

type BooleanSetting = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

/** An on/off pill for one lesson setting, shown on the Learn screen. */
function SettingPill({ setting, label, testID }: { setting: BooleanSetting; label: string; testID: string }) {
  const { state, updateSettings } = useProgress();
  const on = state.settings[setting];
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => {
        tapHaptic();
        updateSettings({ [setting]: !on });
      }}
      style={[styles.pill, on && styles.pillOn]}
    >
      <Text style={[styles.label, on && styles.labelOn]}>
        {label}: {on ? 'On' : 'Off'}
      </Text>
    </Pressable>
  );
}

/** Turns writing questions (typing Jyutping, building Cantonese sentences) on or off. */
export function WritingToggle() {
  return <SettingPill setting="writing" label="✍️ Writing" testID="writing-toggle" />;
}

/** Shows or hides Chinese characters; off means Jyutping only. */
export function CharactersToggle() {
  return <SettingPill setting="characters" label="字 Characters" testID="characters-toggle" />;
}

/** Switches every lesson between casual and formal (polite) Cantonese. */
export function StyleToggle() {
  const { state, updateSettings } = useProgress();
  const formal = state.settings.style === 'formal';
  return (
    <Pressable
      testID="style-toggle"
      accessibilityRole="button"
      accessibilityLabel={`Words: ${formal ? 'Formal' : 'Casual'}`}
      accessibilityHint={`Switches to ${formal ? 'casual' : 'formal'} words`}
      onPress={() => {
        tapHaptic();
        updateSettings({ style: formal ? 'casual' : 'formal' });
      }}
      style={[styles.pill, styles.pillOn]}
    >
      <Text style={[styles.label, styles.labelOn]}>{formal ? '🎩 Words: Formal' : '👋 Words: Casual'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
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
