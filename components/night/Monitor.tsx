import React, { useEffect, useRef } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { CantoText } from '@/components/CantoText';
import { ROOM_IMAGES, toyLook } from '@/components/night/toys';
import { Prowler, ROOM_NAMES, RoomId, ROOMS } from '@/lib/night';
import { ScriptMode } from '@/lib/types';
import { theme } from '@/lib/theme';

interface MonitorProps {
  room: RoomId;
  onRoom: (room: RoomId) => void;
  /** Toys in the room on screen. */
  toys: Prowler[];
  /** Signs show Cantonese (hard mode); otherwise the English meaning. */
  cantonese: boolean;
  script: ScriptMode;
  scary: boolean;
  width: number;
  height: number;
}

/** The map: each column leads down to the control that stops a toy coming that way. */
const MAP: RoomId[][] = [['stage'], ['dining', 'store', 'kitchen'], ['lefthall', 'vent', 'righthall']];

/** The security cameras: the picture from one room, and a map to switch rooms. */
export function Monitor({ room, onRoom, toys, cantonese, script, scary, width, height }: MonitorProps) {
  const fuzz = useRef(new Animated.Value(0)).current;
  const here = toys.map((t) => t.toy).join();
  // A burst of static when the camera changes, or a toy comes or goes.
  useEffect(() => {
    fuzz.setValue(1);
    Animated.timing(fuzz, { toValue: 0, duration: 320, useNativeDriver: true }).start();
  }, [room, here, fuzz]);

  return (
    <View style={[styles.monitor, { width, height }]} testID="monitor">
      <View style={styles.feed}>
        <Image source={ROOM_IMAGES[room]} style={styles.picture} resizeMode="cover" />
        {scary ? <View style={styles.gloom} /> : null}
        <View style={styles.toys}>
          {toys.map((t) => (
            <View key={t.toy} style={styles.toy} testID={`toy-${t.toy}`}>
              <View style={styles.sign}>
                {cantonese ? (
                  <CantoText hanzi={t.word.hanzi} jyutping={t.word.jyutping} mode={script} size="sm" color="#3B1D0A" revealable={false} />
                ) : (
                  <Text style={styles.signText} numberOfLines={2} adjustsFontSizeToFit>
                    {t.word.english}
                  </Text>
                )}
              </View>
              <Image source={toyLook(scary).images[t.toy]} style={styles.toyImage} resizeMode="contain" />
            </View>
          ))}
        </View>
        <Animated.View pointerEvents="none" style={[styles.fuzz, { opacity: fuzz }]}>
          {Array.from({ length: 14 }, (_, i) => (
            <View key={i} style={{ height: 1 + ((i * 7) % 6), backgroundColor: i % 3 ? '#8C97AD' : '#DDE3EE' }} />
          ))}
        </Animated.View>
        <Text style={styles.camera} testID="room-name">
          CAM {ROOMS.indexOf(room) + 1} · {ROOM_NAMES[room]}
        </Text>
        <Text style={styles.live}>● LIVE</Text>
        {toys.length === 0 ? <Text style={styles.nobody}>Nobody here</Text> : null}
      </View>
      <View style={styles.map}>
        {MAP.map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((r) => (
              <Pressable
                key={r}
                testID={`cam-${r}`}
                accessibilityRole="button"
                accessibilityLabel={`Camera: ${ROOM_NAMES[r]}`}
                accessibilityState={{ selected: r === room }}
                onPress={() => onRoom(r)}
                style={[styles.cam, r === room && styles.camOn]}
              >
                <Text style={[styles.camText, r === room && styles.camTextOn]} numberOfLines={1} adjustsFontSizeToFit>
                  {ROOM_NAMES[r]}
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  monitor: {
    gap: 6,
  },
  feed: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#4A5672',
    overflow: 'hidden',
    backgroundColor: '#05070F',
  },
  picture: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  gloom: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(3,4,14,0.5)',
  },
  toys: {
    ...StyleSheet.absoluteFill,
    top: 26,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 4,
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  toy: {
    flex: 1,
    maxWidth: 170,
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sign: {
    minHeight: 36,
    maxWidth: '100%',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#7A4B2A',
    backgroundColor: '#FFF3DC',
    justifyContent: 'center',
  },
  signText: {
    color: '#3B1D0A',
    fontWeight: '800',
    fontSize: 14,
    textAlign: 'center',
  },
  toyImage: {
    flexShrink: 1,
    width: '100%',
    height: 150,
  },
  fuzz: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(20,24,40,0.85)',
    justifyContent: 'space-evenly',
  },
  camera: {
    position: 'absolute',
    left: 8,
    top: 5,
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    textShadowColor: '#000000',
    textShadowRadius: 4,
  },
  live: {
    position: 'absolute',
    right: 8,
    top: 5,
    color: theme.colors.danger,
    fontWeight: '900',
    fontSize: 12,
  },
  nobody: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    color: '#C9D2E3',
    fontWeight: '800',
    fontSize: 13,
    textShadowColor: '#000000',
    textShadowRadius: 4,
  },
  map: {
    gap: 5,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  cam: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#4A5672',
    backgroundColor: '#1A2036',
  },
  camOn: {
    borderColor: theme.colors.accent,
    backgroundColor: '#4A3A12',
  },
  camText: {
    color: '#C9D2E3',
    fontWeight: '700',
    fontSize: 13,
  },
  camTextOn: {
    color: theme.colors.accent,
  },
});
