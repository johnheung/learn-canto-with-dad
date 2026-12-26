import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CantoText } from '@/components/CantoText';
import { TOY_IMAGES } from '@/components/night/toys';
import { ToyId } from '@/lib/night';
import { ScriptMode, Word } from '@/lib/types';
import { theme } from '@/lib/theme';

/** open: eyes in the dark. empty: ruled out by the camera. wrong: shut on nobody. blocked: toy shut out. entered: toy got in. */
export type DoorState = 'open' | 'empty' | 'wrong' | 'blocked' | 'entered';

interface DoorProps {
  word: Word;
  /** The sign shows Cantonese (hard mode); otherwise the English meaning. */
  cantonese: boolean;
  script: ScriptMode;
  /** Shared by every door, 0 (far away) to 1 (here), so the eyes don't give the answer away. */
  approach: Animated.Value;
  state: DoorState;
  toy: ToyId;
  width: number;
  height: number;
  onPress: () => void;
  testID: string;
}

const SIGN_HEIGHT = 58;

export function Door({ word, cantonese, script, approach, state, toy, width, height, onPress, testID }: DoorProps) {
  const shut = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const closed = state === 'wrong' || state === 'blocked';
  const hallway = height - SIGN_HEIGHT;

  useEffect(() => {
    if (!closed) return;
    Animated.timing(shut, { toValue: 1, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [closed, shut]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1300),
        Animated.timing(blink, { toValue: 0.1, duration: 80, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 80, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);

  const eyeScale = approach.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1.5] });

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Shut the door: ${cantonese ? word.jyutping : word.english}`}
      accessibilityState={{ disabled: state !== 'open' }}
      disabled={state !== 'open'}
      onPress={onPress}
      style={[styles.door, { width, height }, state === 'wrong' && styles.wrong, state === 'blocked' && styles.blocked]}
    >
      <View style={styles.sign}>
        {cantonese ? (
          <CantoText hanzi={word.hanzi} jyutping={word.jyutping} mode={script} size="sm" color="#FFF3DC" revealable={false} />
        ) : (
          <Text style={styles.signText} numberOfLines={2} adjustsFontSizeToFit>
            {word.english}
          </Text>
        )}
      </View>
      <View style={styles.hallway}>
        {state === 'open' ? (
          <Animated.View style={[styles.eyes, { transform: [{ scale: eyeScale }, { scaleY: blink }] }]}>
            <View style={styles.eye} />
            <View style={styles.eye} />
          </Animated.View>
        ) : null}
        {state === 'empty' ? <Text style={styles.empty}>📷 nobody</Text> : null}
        {state === 'entered' ? <Text style={styles.empty}>It was here!</Text> : null}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shutter,
            { transform: [{ translateY: shut.interpolate({ inputRange: [0, 1], outputRange: [-hallway - 6, 0] }) }] },
          ]}
        >
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.slat} />
          ))}
        </Animated.View>
        {state === 'blocked' ? (
          <View style={styles.bonk} pointerEvents="none">
            <Image source={TOY_IMAGES[toy]} style={styles.toy} resizeMode="contain" />
            <Text style={styles.bonkText}>BONK!</Text>
          </View>
        ) : null}
        {state === 'wrong' ? <Text style={styles.nobody}>Nobody there</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  door: {
    borderRadius: 14,
    borderWidth: 4,
    borderColor: '#7A4B2A',
    backgroundColor: '#7A4B2A',
    overflow: 'hidden',
  },
  wrong: {
    borderColor: theme.colors.danger,
  },
  blocked: {
    borderColor: theme.colors.success,
  },
  sign: {
    height: SIGN_HEIGHT - 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: '#8C1C2F',
  },
  signText: {
    color: '#FFF3DC',
    fontWeight: '800',
    fontSize: 16,
    textAlign: 'center',
  },
  hallway: {
    flex: 1,
    backgroundColor: '#05070F',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  eyes: {
    flexDirection: 'row',
    gap: 12,
  },
  eye: {
    width: 18,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFE680',
  },
  empty: {
    color: theme.colors.textMuted,
    fontWeight: '800',
    fontSize: 13,
    textAlign: 'center',
  },
  shutter: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#59657F',
    justifyContent: 'space-evenly',
  },
  slat: {
    height: 3,
    backgroundColor: '#3D4660',
  },
  bonk: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toy: {
    width: '80%',
    flex: 1,
    transform: [{ rotate: '14deg' }],
  },
  bonkText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
    marginBottom: 4,
  },
  nobody: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    textAlign: 'center',
  },
});
