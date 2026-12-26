import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, BackHandler, Image, LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/Button';
import { CantoText } from '@/components/CantoText';
import { LessonClock } from '@/components/LessonClock';
import { Briefing } from '@/components/night/Briefing';
import { Monitor } from '@/components/night/Monitor';
import { Office, OFFICE_RATIO, OpeningState } from '@/components/night/Office';
import { toyLook } from '@/components/night/toys';
import { useProgress } from '@/lib/context/ProgressContext';
import { resolveLesson } from '@/lib/content';
import { resolveScript } from '@/lib/engine/difficulty';
import { MIN_PRACTICE_WORDS } from '@/lib/engine/plan';
import { seededRng } from '@/lib/engine/random';
import { planGame, pointsFor } from '@/lib/game';
import { goToTab } from '@/lib/navigation';
import {
  briefingWords,
  canSpend,
  clockLabel,
  Defence,
  DUMPLINGS,
  FULL_POWER,
  LAST_CHANCE_MS,
  NightLoss,
  nightScoreKey,
  Place,
  placeOf,
  POWER_COST,
  powerBonus,
  Prowler,
  RoomId,
  sendToys,
  visitMs,
} from '@/lib/night';
import { useNightSounds } from '@/lib/nightSounds';
import { useSessionTimer } from '@/lib/sessionTimer';
import { speak, useCantoneseVoice } from '@/lib/speech';
import { confirm, feedbackHaptic, tapHaptic } from '@/lib/ui';
import { theme } from '@/lib/theme';

/** Pause after stopping a toy. */
const STOPPED_GAP_MS = 1500;
/** Longer after a toy eats a dumpling, so the missed word can be read and heard. */
const MISSED_GAP_MS = 3000;
/** The scare plays first, then the missed word is spoken. */
const SAY_MISSED_MS = 1300;
/** How often the toys' positions are updated. */
const TICK_MS = 100;
/** How long the mask stays on after a wrong guess. */
const WRONG_MASK_MS = 900;

const ALL_OPEN: Record<Defence, OpeningState> = { left: 'open', mask: 'open', right: 'open' };

/** out: toys on the move. inside: one is in the office, mask now! Then how the visit ended. */
type Phase = 'out' | 'inside' | 'blocked' | 'saved' | 'missed';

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

interface Handlers {
  quit: () => void;
  pause: () => void;
  resume: () => void;
  started: boolean;
  play: ReturnType<typeof useNightSounds>;
  getIn: () => void;
  eat: () => void;
}

function NightShift({ id }: { id: string }) {
  const { state, answer, complete, logSession, recordGameScore } = useProgress();
  const { settings } = state;
  const scary = settings.scaryToys;
  const look = toyLook(scary);
  const ref = useMemo(() => resolveLesson(id, settings.style), [id, settings.style]);
  const [plan] = useState(() => (ref ? planGame(state, ref, seededRng(Date.now()), Date.now()) : null));
  const [rng] = useState(() => seededRng(Date.now() + 1));
  const [started, setStarted] = useState(false);
  const timer = useSessionTimer();
  const play = useNightSounds(settings.sound);
  const { voice } = useCantoneseVoice();

  const [visitIndex, setVisitIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('out');
  const [toys, setToys] = useState<Prowler[]>([]);
  /** Where each toy is, in the same order. */
  const [places, setPlaces] = useState<Place[]>([]);
  const [openings, setOpenings] = useState(ALL_OPEN);
  const [camerasUp, setCamerasUp] = useState(false);
  const [room, setRoom] = useState<RoomId>('stage');
  const [maskOn, setMaskOn] = useState(false);
  const [power, setPower] = useState(FULL_POWER);
  const [dumplings, setDumplings] = useState(DUMPLINGS);
  const [score, setScore] = useState(0);
  const [wordShown, setWordShown] = useState(false);
  const [area, setArea] = useState({ width: 0, height: 0 });

  // Mutable game state read by animation and timer callbacks, which outlive renders.
  const game = useRef({
    phase: 'out' as Phase,
    /** Time into the current phase. */
    elapsed: 0,
    places: '',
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
  const danger = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const maskOff = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gap = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** What the gap timer will do, so it can be run again after a pause. */
  const afterGap = useRef<(() => void) | null>(null);
  const saying = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visits = plan?.waves ?? [];
  const visit = visits[visitIndex];
  const byEar = visits[0]?.promptCantonese ?? true;
  const script = resolveScript(settings.script, plan?.score ?? 0, settings.characters);
  /** The visit is over, one way or another. */
  const over = phase === 'blocked' || phase === 'saved' || phase === 'missed';
  // With no Cantonese sound to go by, the word has to be shown.
  const canHear = settings.sound && voice !== null;
  const showWord = !canHear || wordShown || over;
  const hunter = toys.find((t) => t.word.id === visit?.target.id) ?? null;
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

  /** Latest handlers, for listeners and the clock, which are set up once. */
  const handlers = useRef<Handlers>(null!);

  const stop = () => {
    if (gap.current) clearTimeout(gap.current);
    if (maskOff.current) clearTimeout(maskOff.current);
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

  const enter = (next: Phase) => {
    game.current.phase = next;
    game.current.elapsed = 0;
    setPhase(next);
  };

  // Start each visit: open the doors, say the word, send the toys out.
  const ready = started && area.height > 0;
  useEffect(() => {
    if (!visit || !ready || game.current.over) return;
    const g = game.current;
    const out = sendToys(visit, rng);
    g.visitMistake = false;
    g.places = '';
    enter('out');
    setToys(out);
    setPlaces(out.map(() => 'stage'));
    setOpenings(ALL_OPEN);
    setMaskOn(false);
    setWordShown(false);
    setRoom('stage');
    danger.setValue(0);
    if (visit.promptCantonese && settings.sound) speak(visit.target.hanzi);

    const total = visitMs(plan!.score, visitIndex);
    const clock = setInterval(() => {
      if (g.over || g.paused) return;
      if (g.phase === 'out') {
        g.elapsed += TICK_MS;
        const progress = Math.min(1, g.elapsed / total);
        danger.setValue(progress);
        const now = out.map((t) => placeOf(t, progress));
        if (now.join() !== g.places) {
          if (g.places) handlers.current.play('steps');
          g.places = now.join();
          setPlaces(now);
        }
        if (progress >= 1) handlers.current.getIn();
      } else if (g.phase === 'inside') {
        g.elapsed += TICK_MS;
        if (g.elapsed >= LAST_CHANCE_MS) handlers.current.eat();
      }
    }, TICK_MS);
    return () => clearInterval(clock);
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

  /** The right way in was never closed: the toy is in the office, but the mask can still save her. */
  const getIn = () => {
    if (game.current.phase !== 'out') return;
    if (maskOff.current) clearTimeout(maskOff.current);
    setMaskOn(false);
    setCamerasUp(false);
    enter('inside');
    mistake();
    feedbackHaptic(false);
    play(scary ? 'musicbox' : 'buzz');
  };

  /** No mask in time: it pops up and eats a dumpling. */
  const eat = () => {
    const g = game.current;
    if (!visit || g.phase !== 'inside') return;
    enter('missed');
    g.dumplings -= 1;
    setDumplings(g.dumplings);
    feedbackHaptic(false);
    play(scary ? 'scare' : 'boo');
    pop.setValue(0);
    if (scary) {
      // Lunges out of the dark, rattles, then backs off so the word can be read.
      const move = (toValue: number, duration: number) => Animated.timing(pop, { toValue, duration, useNativeDriver: true });
      Animated.sequence([
        move(1.7, 170),
        ...[1.55, 1.75, 1.58, 1.72, 1.6].map((v) => move(v, 90)),
        move(1, 420),
      ]).start();
    } else Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    sayMissed();
    after(MISSED_GAP_MS, () => (g.dumplings <= 0 ? endNight('dumplings') : nextVisit()));
  };

  const sayMissed = () => {
    if (visit && settings.sound) saying.current = setTimeout(() => speak(visit.target.hanzi), SAY_MISSED_MS);
  };

  /** Shuts a door or puts the mask on. */
  const defend = (way: Defence) => {
    const g = game.current;
    if (!visit || !hunter || g.over || g.paused) return;
    if (g.phase === 'inside') {
      if (way !== 'mask') return;
      setMaskOn(true);
      play('phew');
      spend(POWER_COST.lastChance);
      enter('saved');
      sayMissed();
      after(MISSED_GAP_MS, () => (g.power <= 0 ? endNight('power') : nextVisit()));
      return;
    }
    if (g.phase !== 'out' || openings[way] !== 'open') return;
    setCamerasUp(false);
    play(way === 'mask' ? 'mask' : 'slam');
    if (way === 'mask') setMaskOn(true);
    if (hunter.route === way) {
      enter('blocked');
      setOpenings((o) => ({ ...o, [way]: 'blocked' }));
      if (!g.visitMistake) {
        g.cleanVisits += 1;
        answer([visit.target.id], true);
      }
      g.score += pointsFor(g.combo);
      g.combo += 1;
      setScore(g.score);
      feedbackHaptic(true);
      after(STOPPED_GAP_MS, nextVisit);
      return;
    }
    setOpenings((o) => ({ ...o, [way]: 'wrong' }));
    if (way === 'mask') maskOff.current = setTimeout(() => setMaskOn(false), WRONG_MASK_MS);
    mistake();
    feedbackHaptic(false);
    play('buzz');
    spend(POWER_COST.wrong);
    if (g.power <= 0) {
      enter('blocked');
      after(STOPPED_GAP_MS, () => endNight('power'));
    }
  };

  const spend = (cost: number) => {
    const g = game.current;
    g.power = Math.max(0, g.power - cost);
    setPower(g.power);
  };
  /** Pays for help while the toys are out; false if there isn't enough power. */
  const pay = (cost: number) => {
    const g = game.current;
    if (!visit || g.phase !== 'out' || g.over || g.paused || !canSpend(g.power, cost)) return false;
    tapHaptic();
    spend(cost);
    return true;
  };

  const listen = () => {
    if (visit && pay(POWER_COST.listen)) speak(visit.target.hanzi);
  };
  const revealWord = () => {
    if (!wordShown && pay(POWER_COST.showWord)) setWordShown(true);
  };
  const toggleCameras = () => {
    if (camerasUp) setCamerasUp(false);
    else if (pay(POWER_COST.camera)) {
      play('camera');
      setCamerasUp(true);
    }
  };
  const changeRoom = (next: RoomId) => {
    play('camera');
    setRoom(next);
  };

  const pause = () => {
    game.current.paused = true;
    if (gap.current) clearTimeout(gap.current);
  };
  const resume = () => {
    const g = game.current;
    if (!g.paused || g.over) return;
    g.paused = false;
    if (afterGap.current) after(500, afterGap.current);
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

  handlers.current = { quit, pause, resume, started, play, getIn, eat };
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
          scary={scary}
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

  // The office keeps its shape; the cameras use all the room there is.
  const officeWidth = Math.min(area.width, area.height * OFFICE_RATIO);
  const eyes = phase === 'out' ? toys.filter((_, i) => places[i] === 'entrance').map((t) => t.route) : [];
  const toyName = hunter ? look.names[hunter.toy] : '';
  const outcome =
    phase === 'inside'
      ? `${toyName} is in here!`
      : phase === 'missed'
        ? `${toyName} ate a dumpling!`
        : phase === 'saved'
          ? 'Phew! It thinks you\'re a toy.'
          : phase === 'blocked'
            ? power <= 0
              ? 'The lights are going out…'
              : `You stopped ${toyName}!`
            : null;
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

      <View style={[styles.prompt, phase === 'inside' && styles.promptAlarm]} testID="prompt">
        {phase === 'inside' ? (
          <>
            <Text style={[styles.promptLabel, styles.promptLabelAlarm]}>{outcome}</Text>
            <Text style={styles.listenHint}>😱 Quick! Mask on!</Text>
          </>
        ) : visit.promptCantonese ? (
          <>
            <Text style={styles.promptLabel}>{outcome ?? (showWord ? 'Find the toy that means…' : 'Find the toy with this word')}</Text>
            {showWord ? (
              <CantoText
                hanzi={visit.target.hanzi}
                jyutping={visit.target.jyutping}
                mode={script === 'characters' && (wordShown || over) ? 'both' : script}
                size="md"
                revealable={false}
              />
            ) : (
              <Text style={styles.listenHint}>👂 Listen!</Text>
            )}
            {over ? <Text style={styles.meaning}>= {visit.target.english}</Text> : null}
          </>
        ) : (
          <>
            <Text style={styles.promptLabel}>{outcome ?? 'Find the toy with the Cantonese for…'}</Text>
            <Text style={styles.promptEnglish}>“{visit.target.english}”</Text>
            {over ? (
              <CantoText hanzi={visit.target.hanzi} jyutping={visit.target.jyutping} mode={script === 'characters' ? 'both' : script} size="sm" revealable={false} />
            ) : null}
          </>
        )}
      </View>
      <View style={styles.dangerTrack} accessibilityLabel="How close the toy is">
        <Animated.View style={[styles.dangerFill, { width: danger.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>

      <View style={styles.view} testID="view" onLayout={onLayout}>
        {area.height > 0 ? (
          camerasUp ? (
            <Monitor
              room={room}
              onRoom={changeRoom}
              toys={toys.filter((_, i) => places[i] === room)}
              cantonese={!visit.promptCantonese}
              script={script}
              scary={scary}
              width={area.width}
              height={area.height}
            />
          ) : (
            <Office
              key={visitIndex}
              openings={openings}
              eyes={eyes}
              toy={hunter?.toy ?? null}
              inside={phase === 'inside' || phase === 'saved' || openings.mask === 'blocked'}
              maskOn={maskOn}
              scary={scary}
              width={officeWidth}
              height={officeWidth / OFFICE_RATIO}
            />
          )
        ) : null}
      </View>

      <View style={styles.tools}>
        <Tool
          testID="cameras"
          label={camerasUp ? '📹 Put down' : '📹 Cameras'}
          cost={camerasUp ? 0 : POWER_COST.camera}
          disabled={phase !== 'out' || (!camerasUp && !canSpend(power, POWER_COST.camera))}
          onPress={toggleCameras}
        />
        {visit.promptCantonese && settings.sound ? (
          <Tool testID="listen" label="🔊 Again" cost={POWER_COST.listen} disabled={phase !== 'out' || !canSpend(power, POWER_COST.listen)} onPress={listen} />
        ) : null}
        {visit.promptCantonese && canHear ? (
          <Tool
            testID="show-word"
            label="💡 Show"
            cost={POWER_COST.showWord}
            disabled={phase !== 'out' || wordShown || !canSpend(power, POWER_COST.showWord)}
            onPress={revealWord}
          />
        ) : null}
      </View>
      <View style={styles.tools}>
        <Control testID="defend-left" icon="🚪" label="Left door" state={openings.left} disabled={phase !== 'out'} onPress={() => defend('left')} />
        <Control
          testID="defend-mask"
          icon="🎭"
          label="Mask"
          state={openings.mask}
          urgent={phase === 'inside'}
          disabled={phase !== 'out' && phase !== 'inside'}
          onPress={() => defend('mask')}
        />
        <Control testID="defend-right" icon="🚪" label="Right door" state={openings.right} disabled={phase !== 'out'} onPress={() => defend('right')} />
      </View>

      {phase === 'missed' && hunter ? (
        <View pointerEvents="none" testID="boo" style={styles.boo}>
          <Animated.View style={[styles.booPop, { transform: [{ scale: pop }] }]}>
            {scary ? null : <Text style={styles.booText}>BOO!</Text>}
            <Image source={look.images[hunter.toy]} style={styles.booToy} resizeMode="contain" />
            {scary ? null : <Text style={styles.booDetail}>Yum, dumpling! 🥟</Text>}
          </Animated.View>
          {scary ? <Text style={styles.booDetail}>It took a dumpling… 🥟</Text> : null}
          <View style={styles.booWord}>
            <CantoText hanzi={visit.target.hanzi} jyutping={visit.target.jyutping} mode={script === 'characters' ? 'both' : script} size="md" revealable={false} />
            <Text style={styles.meaning}>= {visit.target.english}</Text>
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

/** One of the three ways to stop a toy. */
function Control({
  icon,
  label,
  state,
  urgent = false,
  disabled,
  onPress,
  testID,
}: {
  icon: string;
  label: string;
  state: OpeningState;
  urgent?: boolean;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  const off = disabled || (state !== 'open' && !urgent);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        state === 'wrong' && styles.controlWrong,
        state === 'blocked' && styles.controlRight,
        urgent && styles.controlUrgent,
        off && state === 'open' && styles.toolOff,
        pressed && styles.toolPressed,
      ]}
    >
      <Text style={styles.controlIcon}>{icon}</Text>
      <Text style={styles.toolLabel} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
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
      <Text style={styles.toolCost}>{cost > 0 ? `−${cost}% power` : 'free'}</Text>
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
    minHeight: 92,
    marginHorizontal: theme.spacing(4),
    marginTop: theme.spacing(2),
    padding: theme.spacing(2),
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
  promptLabelAlarm: {
    color: '#FFFFFF',
  },
  promptAlarm: {
    backgroundColor: theme.colors.dangerDark,
  },
  dangerTrack: {
    height: 4,
    marginHorizontal: theme.spacing(6),
    marginTop: 6,
    borderRadius: 2,
    backgroundColor: theme.colors.surfaceAlt,
    overflow: 'hidden',
  },
  dangerFill: {
    height: '100%',
    backgroundColor: theme.colors.danger,
  },
  view: {
    flex: 1,
    marginHorizontal: theme.spacing(4),
    marginVertical: theme.spacing(2),
    alignItems: 'center',
    justifyContent: 'center',
  },
  boo: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(5,7,15,0.94)',
    padding: theme.spacing(5),
    gap: theme.spacing(5),
  },
  booPop: {
    width: '100%',
    flexShrink: 1,
    alignItems: 'center',
  },
  booWord: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: theme.spacing(3),
    paddingHorizontal: theme.spacing(6),
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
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
    gap: theme.spacing(2),
    paddingHorizontal: theme.spacing(4),
    paddingBottom: theme.spacing(2),
  },
  tool: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing(1.5),
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primaryDark,
  },
  control: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing(2),
    paddingHorizontal: 4,
    borderRadius: theme.radius.md,
    borderWidth: 3,
    borderColor: '#C2543F',
    backgroundColor: '#7C2A24',
  },
  controlWrong: {
    borderColor: theme.colors.locked,
    backgroundColor: theme.colors.locked,
  },
  controlRight: {
    borderColor: theme.colors.success,
    backgroundColor: theme.colors.successDark,
  },
  controlUrgent: {
    borderColor: '#FFFFFF',
    backgroundColor: theme.colors.danger,
    opacity: 1,
  },
  controlIcon: {
    fontSize: 22,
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
    fontSize: 14,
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
