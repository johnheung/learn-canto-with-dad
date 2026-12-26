import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, BackHandler, Easing, Image, LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/Button';
import { CantoText } from '@/components/CantoText';
import { LessonClock } from '@/components/LessonClock';
import { Briefing } from '@/components/night/Briefing';
import { Door, DoorState } from '@/components/night/Door';
import { TOY_IMAGES, TOY_NAMES } from '@/components/night/toys';
import { useProgress } from '@/lib/context/ProgressContext';
import { resolveLesson } from '@/lib/content';
import { resolveScript } from '@/lib/engine/difficulty';
import { MIN_PRACTICE_WORDS } from '@/lib/engine/plan';
import { seededRng } from '@/lib/engine/random';
import { planGame, pointsFor } from '@/lib/game';
import { goToTab } from '@/lib/navigation';
import {
  approachMs,
  briefingWords,
  canSpend,
  clockLabel,
  DUMPLINGS,
  emptyHallway,
  FULL_POWER,
  NightLoss,
  nightScoreKey,
  POWER_COST,
  powerBonus,
  toyFor,
} from '@/lib/night';
import { useNightSounds } from '@/lib/nightSounds';
import { useSessionTimer } from '@/lib/sessionTimer';
import { speak, useCantoneseVoice } from '@/lib/speech';
import { confirm, feedbackHaptic, tapHaptic } from '@/lib/ui';
import { theme } from '@/lib/theme';

/** Pause after shutting a toy out. */
const BLOCKED_GAP_MS = 1300;
/** Longer after a toy gets in, so the missed word can be read and heard. */
const MISSED_GAP_MS = 3000;
/** The "boo" plays first, then the missed word is spoken. */
const SAY_MISSED_MS = 1000;

export default function NightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loading } = useProgress();
  if (loading) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={theme.colors.primary} />
      </Screen>
    );
  }
  return <NightShift key={id} id={id} />;
}

function NightShift({ id }: { id: string }) {
  const { state, answer, complete, logSession, recordGameScore } = useProgress();
  const { settings } = state;
  const ref = useMemo(() => resolveLesson(id, settings.style), [id, settings.style]);
  const [plan] = useState(() => (ref ? planGame(state, ref, seededRng(Date.now()), Date.now()) : null));
  const [rng] = useState(() => seededRng(Date.now() + 1));
  const [started, setStarted] = useState(false);
  const timer = useSessionTimer();
  const play = useNightSounds(settings.sound);
  const { voice } = useCantoneseVoice();

  const [visitIndex, setVisitIndex] = useState(0);
  const [doors, setDoors] = useState<DoorState[]>([]);
  const [power, setPower] = useState(FULL_POWER);
  const [dumplings, setDumplings] = useState(DUMPLINGS);
  const [score, setScore] = useState(0);
  const [cameraUsed, setCameraUsed] = useState(false);
  const [result, setResult] = useState<'blocked' | 'missed' | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });

  // Mutable game state read by animation and timer callbacks, which outlive renders.
  const game = useRef({
    visitDone: false,
    visitMistake: false,
    cleanVisits: 0,
    mistakes: 0,
    power: FULL_POWER,
    dumplings: DUMPLINGS,
    combo: 0,
    score: 0,
    paused: false,
    over: false,
  });
  const approach = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const gap = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** What the gap timer will do, so it can be run again after a pause. */
  const afterGap = useRef<(() => void) | null>(null);
  const saying = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visits = plan?.waves ?? [];
  const visit = visits[visitIndex];
  const byEar = visits[0]?.promptCantonese ?? true;
  const script = resolveScript(settings.script, plan?.score ?? 0, settings.characters);
  // With no Cantonese sound to go by, the word has to be shown.
  const canHear = settings.sound && voice !== null;
  const showWord = !canHear || cameraUsed || result !== null;
  const toy = toyFor(visitIndex);
  const lessonId = !ref ? id : ref.kind === 'practice' ? 'practice' : ref.kind === 'checkpoint' ? `${ref.unit.id}-checkpoint` : ref.lesson.id;
  const title = ref?.kind === 'lesson' ? `Night ${ref.lessonIndex + 1}: ${ref.lesson.title}` : 'Extra shift';

  const log = useCallback(
    (completed: boolean, stars: number) =>
      logSession({
        lessonId,
        kind: ref?.kind ?? 'lesson',
        mode: 'night',
        startedAt: timer.startedAt,
        activeMs: timer.activeMs(),
        stars,
        accuracy: visits.length ? game.current.cleanVisits / visits.length : 0,
        completed,
      }),
    [lessonId, ref, timer, visits.length, logSession],
  );

  const stop = () => {
    anim.current?.stop();
    if (gap.current) clearTimeout(gap.current);
    if (saying.current) clearTimeout(saying.current);
  };
  useEffect(() => stop, []);

  const endNight = (lost?: NightLoss) => {
    const g = game.current;
    if (g.over || !ref) return;
    g.over = true;
    stop();
    const time = String(timer.activeMs());
    if (lost) {
      log(false, 0);
      router.replace({
        pathname: '/lesson/complete',
        params: { kind: ref.kind, failed: '1', gameOver: '1', game: 'night', lost, score: String(g.score), time },
      });
      return;
    }
    play('morning');
    const finalScore = g.score + powerBonus(g.power);
    const done = complete({
      kind: ref.kind,
      id: lessonId,
      unitIndex: ref.kind === 'practice' ? undefined : ref.unit.index,
      correct: g.cleanVisits,
      total: visits.length,
      mistakes: g.mistakes,
    });
    const best = recordGameScore(nightScoreKey(lessonId), finalScore);
    log(true, done.starsEarned);
    const params = {
      xp: String(done.xpEarned),
      accuracy: String(Math.round((g.cleanVisits / Math.max(1, visits.length)) * 100)),
      kind: ref.kind,
      passed: '1',
      stars: String(done.starsEarned),
      time,
      game: 'night',
      score: String(finalScore),
      best: best ? '1' : '0',
      ...(done.sticker ? { sticker: done.sticker.sticker.wordId, stickerNew: done.sticker.isNew ? '1' : '0' } : {}),
      ...(done.pageCompleted ? { page: done.pageCompleted } : {}),
      ...(done.newStage !== undefined ? { stage: String(done.newStage) } : {}),
    };
    // Leaving the screen cuts sounds off, so let the morning bell ring first.
    setMorning(true);
    setTimeout(() => router.replace({ pathname: '/lesson/complete', params }), 1700);
  };
  const [morning, setMorning] = useState(false);

  const after = (ms: number, then: () => void) => {
    afterGap.current = then;
    gap.current = setTimeout(() => {
      afterGap.current = null;
      then();
    }, ms);
  };

  const nextVisit = () => {
    if (game.current.over) return;
    if (visitIndex + 1 >= visits.length) endNight();
    else setVisitIndex((i) => i + 1);
  };

  /** The toys come closer, from `from` (0 far, 1 here). */
  const walk = (from: number) => {
    anim.current = Animated.timing(approach, {
      toValue: 1,
      duration: Math.max(300, (1 - from) * approachMs(plan!.score, visitIndex)),
      easing: Easing.linear,
      useNativeDriver: true,
    });
    anim.current.start(({ finished }) => finished && gotIn());
  };

  // Start each visit: open the doors, say the word, send the toy.
  const ready = started && area.height > 0;
  useEffect(() => {
    if (!visit || !ready || game.current.over) return;
    game.current.visitDone = false;
    game.current.visitMistake = false;
    setDoors(visit.options.map(() => 'open'));
    setCameraUsed(false);
    setResult(null);
    if (visit.promptCantonese && settings.sound) speak(visit.target.hanzi);
    approach.setValue(0);
    walk(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitIndex, ready]);

  const mistake = () => {
    const g = game.current;
    g.combo = 0;
    if (g.visitMistake || !visit) return;
    g.visitMistake = true;
    g.mistakes += 1;
    answer([visit.target.id], false);
  };

  /** The right door was never shut: the toy pops in and eats a dumpling. */
  const gotIn = () => {
    const g = game.current;
    if (!visit || g.visitDone || g.over) return;
    g.visitDone = true;
    mistake();
    g.dumplings -= 1;
    setDumplings(g.dumplings);
    setDoors((ds) => ds.map((d, lane) => (visit.options[lane].id === visit.target.id ? 'entered' : d === 'open' ? 'empty' : d)));
    setResult('missed');
    feedbackHaptic(false);
    play('boo');
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    if (settings.sound) saying.current = setTimeout(() => speak(visit.target.hanzi), SAY_MISSED_MS);
    after(MISSED_GAP_MS, () => (g.dumplings <= 0 ? endNight('dumplings') : nextVisit()));
  };

  const shutDoor = (lane: number) => {
    const g = game.current;
    if (!visit || g.visitDone || g.over || g.paused || doors[lane] !== 'open') return;
    play('slam');
    if (visit.options[lane].id === visit.target.id) {
      g.visitDone = true;
      anim.current?.stop();
      if (!g.visitMistake) {
        g.cleanVisits += 1;
        answer([visit.target.id], true);
      }
      g.score += pointsFor(g.combo);
      g.combo += 1;
      setScore(g.score);
      setDoors((ds) => ds.map((d, i) => (i === lane ? 'blocked' : d === 'open' ? 'empty' : d)));
      setResult('blocked');
      feedbackHaptic(true);
      after(BLOCKED_GAP_MS, nextVisit);
      return;
    }
    setDoors((ds) => ds.map((d, i) => (i === lane ? 'wrong' : d)));
    mistake();
    feedbackHaptic(false);
    play('buzz');
    spend(POWER_COST.wrongDoor);
    if (g.power <= 0) {
      g.visitDone = true;
      anim.current?.stop();
      after(BLOCKED_GAP_MS, () => endNight('power'));
    }
  };

  const spend = (cost: number) => {
    const g = game.current;
    g.power = Math.max(0, g.power - cost);
    setPower(g.power);
  };

  const listen = () => {
    const g = game.current;
    if (!visit || g.visitDone || g.over || !canSpend(g.power, POWER_COST.listen)) return;
    tapHaptic();
    spend(POWER_COST.listen);
    speak(visit.target.hanzi);
  };

  const checkCamera = () => {
    const g = game.current;
    if (!visit || g.visitDone || g.over || cameraUsed || !canSpend(g.power, POWER_COST.camera)) return;
    tapHaptic();
    play('camera');
    spend(POWER_COST.camera);
    setCameraUsed(true);
    const lane = emptyHallway(visit, doors.flatMap((d, i) => (d === 'open' ? [] : [i])), rng);
    if (lane !== null) setDoors((ds) => ds.map((d, i) => (i === lane ? 'empty' : d)));
  };

  const pause = () => {
    game.current.paused = true;
    anim.current?.stop();
    if (gap.current) clearTimeout(gap.current);
  };
  const resume = () => {
    const g = game.current;
    if (!g.paused || g.over) return;
    g.paused = false;
    if (afterGap.current) after(500, afterGap.current);
    else if (!g.visitDone) approach.stopAnimation((v) => walk(v));
  };

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const quit = async () => {
    const g = game.current;
    if (g.over || g.paused) return;
    if (!started) return leave();
    pause();
    if (await confirm('Quit the shift?', "You'll lose your progress tonight.", 'Quit')) {
      g.over = true;
      stop();
      if (visitIndex > 0) log(false, 0);
      leave();
    } else resume();
  };

  // Latest handlers for listeners that are set up once.
  const handlers = useRef({ quit, pause, resume, started });
  handlers.current = { quit, pause, resume, started };
  /** Paused because the app went to the background, not by the quit question. */
  const away = useRef(false);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      handlers.current.quit();
      return true;
    });
    // Toys don't sneak in while the phone is locked or another app is open.
    const app = AppState.addEventListener('change', (next) => {
      const g = game.current;
      if (!handlers.current.started || g.over) return;
      if (next === 'background' && !g.paused) {
        away.current = true;
        handlers.current.pause();
      } else if (next === 'active' && away.current) {
        away.current = false;
        handlers.current.resume();
      }
    });
    return () => {
      back.remove();
      app.remove();
    };
  }, []);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== area.width || height !== area.height) setArea({ width, height });
  };

  if (!ref || !plan) return <Message title="Night shift not found" />;
  if (visits.length === 0) {
    return (
      <Message
        title="Nothing to guard yet"
        detail={`Finish a lesson first. Practice shifts use words you've learned (at least ${MIN_PRACTICE_WORDS}).`}
      />
    );
  }
  if (!started) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <Briefing
          title={title}
          words={briefingWords(visits)}
          script={script}
          sound={settings.sound}
          byEar={byEar}
          onStart={() => setStarted(true)}
          onClose={leave}
        />
      </Screen>
    );
  }
  if (morning) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']} style={[styles.center, styles.morning]}>
        <Text style={styles.morningClock} testID="morning">
          6 AM
        </Text>
        <Text style={styles.morningText}>🌅 {dumplings === DUMPLINGS ? 'Every dumpling is safe!' : 'You made it to morning!'}</Text>
      </Screen>
    );
  }

  const lanes = visit.options.length;
  // Four doors go two by two on a phone, side by side where there's room.
  const columns = lanes === 4 && area.width < 560 ? 2 : lanes;
  const rows = Math.ceil(lanes / columns);
  const doorWidth = Math.min(190, (area.width - GAP * (columns - 1)) / columns);
  const doorHeight = Math.min(rows === 1 ? 320 : 240, (area.height - GAP * (rows - 1)) / rows);
  const lowPower = power <= 25;

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} style={styles.room}>
      <View style={styles.hud}>
        <Pressable testID="quit" onPress={quit} hitSlop={12} accessibilityLabel="Quit the shift">
          <Ionicons name="close" size={30} color={theme.colors.textMuted} />
        </Pressable>
        <Text style={styles.clock} testID="clock">
          {clockLabel(visitIndex, visits.length)}
        </Text>
        <LessonClock elapsedMs={timer.activeMs} />
        <Text style={styles.dumplings} testID="dumplings" accessibilityLabel={`${dumplings} dumplings left`}>
          {'🥟'.repeat(Math.max(0, dumplings))}
          <Text style={styles.eaten}>{'·'.repeat(DUMPLINGS - Math.max(0, dumplings))}</Text>
        </Text>
      </View>
      <View style={styles.powerRow}>
        <Text style={[styles.power, lowPower && styles.powerLow]} testID="power">
          🔋 {power}%
        </Text>
        <View style={styles.powerTrack}>
          <View style={[styles.powerFill, { width: `${power}%` }, lowPower && styles.powerFillLow]} />
        </View>
        <Text style={styles.score} testID="score">
          {score}
        </Text>
      </View>

      <View style={styles.prompt} testID="prompt">
        {visit.promptCantonese ? (
          <>
            <Text style={styles.promptLabel}>
              {result === 'missed'
                ? `${TOY_NAMES[toy]} got in!`
                : result === 'blocked'
                  ? `You shut out ${TOY_NAMES[toy]}!`
                  : showWord
                    ? 'Shut the door that means…'
                    : 'Someone is coming…'}
            </Text>
            {showWord ? (
              <CantoText
                hanzi={visit.target.hanzi}
                jyutping={visit.target.jyutping}
                mode={script === 'characters' && (cameraUsed || result) ? 'both' : script}
                size="md"
                revealable={false}
              />
            ) : (
              <Text style={styles.listenHint}>👂 Listen! Which door?</Text>
            )}
            {result ? <Text style={styles.meaning}>= {visit.target.english}</Text> : null}
          </>
        ) : (
          <>
            <Text style={styles.promptLabel}>
              {result === 'missed' ? `${TOY_NAMES[toy]} got in!` : result === 'blocked' ? `You shut out ${TOY_NAMES[toy]}!` : 'Shut the door with the Cantonese for…'}
            </Text>
            <Text style={styles.promptEnglish}>“{visit.target.english}”</Text>
            {result ? (
              <CantoText hanzi={visit.target.hanzi} jyutping={visit.target.jyutping} mode={script === 'characters' ? 'both' : script} size="sm" revealable={false} />
            ) : null}
          </>
        )}
      </View>

      <View style={styles.doors} onLayout={onLayout}>
        {area.height > 0
          ? visit.options.map((word, lane) => (
              <Door
                key={`${visitIndex}-${lane}`}
                testID={`door-${lane}`}
                word={word}
                cantonese={!visit.promptCantonese}
                script={script}
                approach={approach}
                state={doors[lane] ?? 'open'}
                toy={toy}
                width={doorWidth}
                height={doorHeight}
                onPress={() => shutDoor(lane)}
              />
            ))
          : null}
        {result === 'missed' ? (
          <Animated.View pointerEvents="none" testID="boo" style={[styles.boo, { transform: [{ scale: pop }] }]}>
            <Text style={styles.booText}>BOO!</Text>
            <Image source={TOY_IMAGES[toy]} style={styles.booToy} resizeMode="contain" />
            <Text style={styles.booDetail}>Yum, dumpling! 🥟</Text>
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.tools}>
        {visit.promptCantonese && settings.sound ? (
          <Tool
            testID="listen"
            label="🔊 Listen again"
            cost={POWER_COST.listen}
            disabled={result !== null || !canSpend(power, POWER_COST.listen)}
            onPress={listen}
          />
        ) : null}
        <Tool
          testID="camera"
          label="📷 Camera"
          cost={POWER_COST.camera}
          disabled={result !== null || cameraUsed || !canSpend(power, POWER_COST.camera)}
          onPress={checkCamera}
        />
      </View>
    </Screen>
  );
}

function Tool({ label, cost, disabled, onPress, testID }: { label: string; cost: number; disabled: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, disabled && styles.toolOff, pressed && styles.toolPressed]}
    >
      <Text style={styles.toolLabel}>{label}</Text>
      <Text style={styles.toolCost}>−{cost}% power</Text>
    </Pressable>
  );
}

function Message({ title, detail }: { title: string; detail?: string }) {
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.message}>
        <Text style={styles.messageTitle}>{title}</Text>
        {detail ? <Text style={styles.messageDetail}>{detail}</Text> : null}
        <Button testID="message-ok" label="OK" onPress={() => goToTab('/')} />
      </ScrollView>
    </Screen>
  );
}

const GAP = 10;

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  room: {
    backgroundColor: '#0D1024',
  },
  morning: {
    backgroundColor: '#F5B83D',
    gap: theme.spacing(3),
  },
  morningClock: {
    color: '#3B1D0A',
    fontSize: 72,
    fontWeight: '900',
  },
  morningText: {
    color: '#3B1D0A',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(3),
    paddingHorizontal: theme.spacing(5),
    paddingTop: theme.spacing(3),
  },
  clock: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '900',
  },
  dumplings: {
    fontSize: 20,
  },
  eaten: {
    color: theme.colors.locked,
    fontWeight: '900',
  },
  powerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(3),
    paddingHorizontal: theme.spacing(5),
    paddingTop: theme.spacing(2),
  },
  power: {
    color: theme.colors.success,
    fontWeight: '900',
    fontSize: 15,
  },
  powerLow: {
    color: theme.colors.danger,
  },
  powerTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  powerFill: {
    height: '100%',
    backgroundColor: theme.colors.success,
  },
  powerFillLow: {
    backgroundColor: theme.colors.danger,
  },
  score: {
    color: theme.colors.accent,
    fontWeight: '900',
    fontSize: 18,
  },
  prompt: {
    minHeight: 104,
    marginHorizontal: theme.spacing(5),
    marginTop: theme.spacing(3),
    padding: theme.spacing(3),
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  promptLabel: {
    color: theme.colors.textMuted,
    fontWeight: '700',
    textAlign: 'center',
  },
  listenHint: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: '800',
  },
  meaning: {
    color: theme.colors.accent,
    fontWeight: '800',
    fontSize: 16,
    textAlign: 'center',
  },
  promptEnglish: {
    color: theme.colors.text,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  doors: {
    flex: 1,
    margin: theme.spacing(4),
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'center',
    gap: GAP,
  },
  boo: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  booText: {
    color: '#FFFFFF',
    fontSize: 44,
    fontWeight: '900',
    textShadowColor: '#000000',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 2 },
  },
  booToy: {
    width: '85%',
    maxWidth: 380,
    flexShrink: 1,
    aspectRatio: 1,
  },
  booDetail: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    textShadowColor: '#000000',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 1 },
  },
  tools: {
    flexDirection: 'row',
    gap: theme.spacing(3),
    paddingHorizontal: theme.spacing(4),
    paddingBottom: theme.spacing(4),
  },
  tool: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing(3),
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primaryDark,
  },
  toolOff: {
    opacity: 0.4,
  },
  toolPressed: {
    transform: [{ translateY: 2 }],
  },
  toolLabel: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  toolCost: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '700',
  },
  message: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: theme.spacing(6),
    gap: theme.spacing(4),
  },
  messageTitle: {
    color: theme.colors.text,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  messageDetail: {
    color: theme.colors.textMuted,
    fontSize: 16,
    textAlign: 'center',
  },
});
