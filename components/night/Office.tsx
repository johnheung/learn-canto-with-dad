import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { TOY_IMAGES } from '@/components/night/toys';
import { Defence, DEFENCES, ToyId } from '@/lib/night';
import { theme } from '@/lib/theme';

/** The office picture's width over its height. */
export const OFFICE_RATIO = 880 / 800;

/** Where the doorways and the vent are in the office picture, in percent. */
const OPENINGS = {
  left: { left: '3.98%', top: '26%', width: '23.07%', height: '51.5%' },
  right: { left: '72.95%', top: '26%', width: '23.07%', height: '51.5%' },
  mask: { left: '37.05%', top: '8%', width: '25.9%', height: '16%' },
} as const;

/** open; shut on nobody; or shut with the toy bumping into it. */
export type OpeningState = 'open' | 'wrong' | 'blocked';

interface OfficeProps {
  openings: Record<Defence, OpeningState>;
  /** Entrances with a toy waiting in the dark. */
  eyes: Defence[];
  /** The toy that has been stopped, or has got in. */
  toy: ToyId | null;
  /** A toy is in the room, and the mask could still save her. */
  inside: boolean;
  maskOn: boolean;
  width: number;
  height: number;
}

/** The room she guards from: a door each side, and the vent above. */
export function Office({ openings, eyes, toy, inside, maskOn, width, height }: OfficeProps) {
  return (
    <View style={[styles.office, { width, height }]} testID="office">
      <Image source={require('@/assets/night/office.jpg')} style={[StyleSheet.absoluteFill, styles.fill]} resizeMode="stretch" />
      {DEFENCES.map((d) => (
        <View key={d} style={[styles.opening, OPENINGS[d]]}>
          {eyes.includes(d) && openings[d] === 'open' ? <Eyes /> : null}
          {d === 'mask' ? null : <Shutter state={openings[d]} toy={toy} />}
        </View>
      ))}
      {inside && toy ? <Intruder toy={toy} /> : null}
      <Mask on={maskOn} />
    </View>
  );
}

function Eyes() {
  const blink = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(900),
        Animated.timing(blink, { toValue: 0.1, duration: 80, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 80, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);
  return (
    <Animated.View style={[styles.eyes, { transform: [{ scaleY: blink }] }]} testID="eyes">
      <View style={styles.eye} />
      <View style={styles.eye} />
    </Animated.View>
  );
}

function Shutter({ state, toy }: { state: OpeningState; toy: ToyId | null }) {
  const shut = useRef(new Animated.Value(0)).current;
  const closed = state !== 'open';
  useEffect(() => {
    Animated.timing(shut, { toValue: closed ? 1 : 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [closed, shut]);
  return (
    <>
      <Animated.View
        style={[
          styles.shutter,
          state === 'wrong' && styles.shutterWrong,
          state === 'blocked' && styles.shutterBlocked,
          { transform: [{ translateY: shut.interpolate({ inputRange: [0, 1], outputRange: [-400, 0] }) }] },
        ]}
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={styles.slat} />
        ))}
      </Animated.View>
      {state === 'blocked' && toy ? (
        <View style={styles.bonk}>
          <Image source={TOY_IMAGES[toy]} style={styles.bonkToy} resizeMode="contain" />
          <Text style={styles.bonkText}>BONK!</Text>
        </View>
      ) : null}
      {state === 'wrong' ? <Text style={styles.nobody}>Not here</Text> : null}
    </>
  );
}

/** A toy that has got in, leaning closer. */
function Intruder({ toy }: { toy: ToyId }) {
  const near = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(near, { toValue: 1, duration: 3000, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [near]);
  return (
    <Animated.View
      testID="intruder"
      style={[styles.intruder, { transform: [{ scale: near.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.95] }) }] }]}
    >
      <Image source={TOY_IMAGES[toy]} style={styles.fill} resizeMode="contain" />
    </Animated.View>
  );
}

function Mask({ on }: { on: boolean }) {
  const down = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(down, { toValue: on ? 1 : 0, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [on, down]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { transform: [{ translateY: down.interpolate({ inputRange: [0, 1], outputRange: [-1000, 0] }) }] }]}
    >
      <Image source={require('@/assets/night/mask.png')} style={styles.fill} resizeMode="stretch" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  office: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#05070F',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  opening: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  eyes: {
    flexDirection: 'row',
    gap: 9,
  },
  eye: {
    width: 14,
    height: 17,
    borderRadius: 8,
    backgroundColor: '#FFE680',
  },
  shutter: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#59657F',
    borderWidth: 3,
    borderColor: '#59657F',
    justifyContent: 'space-evenly',
  },
  shutterWrong: {
    borderColor: theme.colors.danger,
  },
  shutterBlocked: {
    borderColor: theme.colors.success,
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
  bonkToy: {
    width: '94%',
    height: '60%',
    transform: [{ rotate: '14deg' }],
  },
  bonkText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 15,
  },
  nobody: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    textAlign: 'center',
  },
  intruder: {
    ...StyleSheet.absoluteFill,
  },
});
