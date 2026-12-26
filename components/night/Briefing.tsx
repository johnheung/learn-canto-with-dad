import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/Button';
import { CantoText } from '@/components/CantoText';
import { SpeakerButton } from '@/components/SpeakerButton';
import { toyLook } from '@/components/night/toys';
import { DUMPLINGS, POWER_COST, TOYS } from '@/lib/night';
import { ScriptMode, Word } from '@/lib/types';
import { theme } from '@/lib/theme';

interface BriefingProps {
  title: string;
  words: Word[];
  script: ScriptMode;
  sound: boolean;
  scary: boolean;
  /** Easy: listen for Cantonese. Hard: read English and find the Cantonese door. */
  byEar: boolean;
  onStart: () => void;
  onClose: () => void;
}

/** Before the shift: how to play, and tonight's words to look over with no clock running. */
export function Briefing({ title, words, script, sound, scary, byEar, onStart, onClose }: BriefingProps) {
  return (
    <>
      <View style={styles.header}>
        <Pressable testID="briefing-close" onPress={onClose} hitSlop={12} accessibilityLabel="Leave">
          <Ionicons name="close" size={30} color={theme.colors.textMuted} />
        </Pressable>
        <Text style={styles.title} testID="briefing-title">
          🔦 {title}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.toys}>
          {TOYS.map((t) => (
            <Image key={t} source={toyLook(scary).images[t]} style={styles.toy} resizeMode="contain" />
          ))}
        </View>
        <Text style={styles.intro}>The dim sum shop is closed, but the wind-up toys want the dumplings! Guard them until 6 AM.</Text>
        <View style={styles.rules}>
          <Text style={styles.rule}>
            👂 {byEar ? 'Hear a word. One toy is carrying its meaning.' : 'Read the word. One toy is carrying the Cantonese for it.'}
          </Text>
          <Text style={styles.rule}>📹 Look through the cameras to find that toy and see which way it's coming. The others are decoys.</Text>
          <Text style={styles.rule}>🚪 Left side: shut the left door. Right side: shut the right door.</Text>
          <Text style={styles.rule}>🎭 Middle: the vent has no door, so put on the mask. The toy will think you're a toy too!</Text>
          <Text style={styles.rule}>😱 If a toy gets in, quick, mask on! That uses {POWER_COST.lastChance}% power.</Text>
          <Text style={styles.rule}>🔋 A wrong guess uses {POWER_COST.wrong}% power. No power means lights out!</Text>
          <Text style={styles.rule}>🥟 You have {DUMPLINGS} dumplings. A toy that isn't stopped eats one.</Text>
        </View>
        <Text style={styles.section}>Tonight's words</Text>
        {words.map((w) => (
          <View key={w.id} style={styles.word}>
            <SpeakerButton text={w.hanzi} enabled={sound} />
            <View style={styles.wordText}>
              <CantoText hanzi={w.hanzi} jyutping={w.jyutping} mode={script === 'characters' ? 'both' : script} size="sm" align="flex-start" revealable={false} />
              <Text style={styles.english}>{w.english}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Button testID="start-shift" label="Start the shift" onPress={onStart} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(3),
    paddingHorizontal: theme.spacing(5),
    paddingTop: theme.spacing(3),
  },
  title: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 22,
    fontWeight: '900',
  },
  content: {
    padding: theme.spacing(5),
    gap: theme.spacing(3),
  },
  toys: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing(2),
  },
  toy: {
    flex: 1,
    maxWidth: 110,
    height: 84,
  },
  intro: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  rules: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing(4),
    gap: theme.spacing(2),
  },
  rule: {
    color: theme.colors.text,
    fontSize: 15,
  },
  section: {
    color: theme.colors.textMuted,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: theme.spacing(2),
  },
  word: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(3),
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing(3),
  },
  wordText: {
    flex: 1,
  },
  english: {
    color: theme.colors.text,
    fontSize: 15,
  },
  footer: {
    padding: theme.spacing(4),
  },
});
