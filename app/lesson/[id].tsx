import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
// Consistent across Android versions with edge-to-edge, unlike React Native's own.
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { StatPill } from '@/components/StatPills';
import { ExerciseView } from '@/components/exercises';
import { useProgress } from '@/lib/context/ProgressContext';
import { goToTab } from '@/lib/navigation';
import { resolveLesson } from '@/lib/content';
import { resolveScript } from '@/lib/engine/difficulty';
import { planLesson, MIN_PRACTICE_WORDS } from '@/lib/engine/plan';
import { seededRng } from '@/lib/engine/random';
import { currentHearts, savedPlace } from '@/lib/progress';
import { useSessionTimer } from '@/lib/sessionTimer';
import {
  advance,
  answerCurrent,
  answerSkipped,
  correctCount,
  firstSkippedStep,
  isFinished,
  LessonPlace,
  newPlace,
  skipCurrent,
} from '@/lib/lessonPlace';
import { LessonClock } from '@/components/LessonClock';
import { confirm, feedbackHaptic } from '@/lib/ui';
import { theme } from '@/lib/theme';

const PRAISE = ['Nice!', 'Great job!', 'Correct!', 'Excellent!', '好嘢! (hou2 je5)', 'Amazing!'];

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loading } = useProgress();
  // Wait for saved progress, or the lesson would be planned for a brand-new learner.
  if (loading) {
    return (
      <Screen style={styles.loading}>
        <ActivityIndicator color={theme.colors.primary} />
      </Screen>
    );
  }
  return <LessonRunner key={id} id={id} />;
}

function LessonRunner({ id }: { id: string }) {
  const { state, answer, loseHeart, complete, logSession, setLessonPlace } = useProgress();
  const ref = useMemo(() => resolveLesson(id, state.settings.style), [id, state.settings.style]);
  const timer = useSessionTimer();
  const logged = useRef(false);
  /** Set once the lesson ends, so nothing saves its place again. */
  const done = useRef(false);

  // Continue a saved lesson, else plan once on mount; later progress updates must not reshuffle it.
  const [place, setPlace] = useState<LessonPlace | null>(() => {
    if (!ref) return null;
    const saved = savedPlace(state, id);
    if (saved && saved.queue?.length) return saved;
    const plan = planLesson(state, ref, seededRng(Date.now()), Date.now());
    return newPlace(plan.exercises, plan.score, state.settings.style);
  });
  const [feedback, setFeedback] = useState<{ correct: boolean; correction?: string; praise: string; late?: boolean } | null>(
    null,
  );
  // Index into history while looking back at an earlier question; null when on the current one.
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);

  const elapsed = () => (place?.elapsedMs ?? 0) + timer.activeMs();

  // Save her place after every change. While feedback shows, the question is already
  // answered, so a resumed lesson starts at the next one.
  const savePlace = () => {
    if (!place || done.current || place.history.length === 0) return;
    const resumeAt = feedback && !feedback.late ? advance(place) : place;
    setLessonPlace(id, { ...resumeAt, elapsedMs: elapsed() });
  };
  useEffect(() => {
    savePlace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, feedback]);

  /** Records the session in the time log, once. */
  const log = (completed: boolean, stars: number, accuracy: number) => {
    if (logged.current || !ref) return;
    logged.current = true;
    logSession({
      lessonId: ref.kind === 'practice' ? 'practice' : ref.kind === 'checkpoint' ? `${ref.unit.id}-checkpoint` : ref.lesson.id,
      kind: ref.kind,
      mode: 'qa',
      startedAt: timer.startedAt,
      activeMs: timer.activeMs(),
      stars,
      accuracy,
      completed,
    });
  };

  const firstTryAccuracy = () => {
    const tries = Object.values(place?.firstTry ?? {});
    return tries.length ? tries.filter(Boolean).length / tries.length : 0;
  };

  const quit = async () => {
    if (await confirm('Leave lesson?', 'Your place is saved, so you can carry on from here next time.', 'Leave')) {
      // Time spent still counts in the log, even without finishing.
      if (place && place.history.length > 0) {
        savePlace();
        log(false, 0, firstTryAccuracy());
      }
      leave();
    }
  };
  const quitRef = useRef(quit);
  quitRef.current = quit;

  // Android back button: steps back out of a review, otherwise asks before leaving, like ✕.
  const reviewRef = useRef(reviewIndex);
  reviewRef.current = reviewIndex;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (reviewRef.current !== null) setReviewIndex(null);
      else quitRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const isPractice = ref?.kind === 'practice';
  const heartsOn = state.settings.hearts && !isPractice;
  const hearts = currentHearts(state, Date.now());

  if (!ref || !place) {
    return <Message title="Lesson not found" onClose={leave} />;
  }
  if (isPractice && place.exercises.length === 0) {
    return (
      <Message
        title="Nothing to practise yet"
        detail={`Finish a lesson first. Practice reviews words you've learned (at least ${MIN_PRACTICE_WORDS}).`}
        onClose={leave}
      />
    );
  }
  if (heartsOn && hearts === 0 && !feedback) {
    return (
      <Message
        title="Out of hearts"
        detail="Practise words you've learned to earn a heart, or wait for them to refill."
        onClose={() => goToTab('/')}
      />
    );
  }

  const { queue, index, history } = place;
  const exercise = queue[index];
  const originalCount = place.exercises.length;
  const skippedCount = place.skipped.length;
  const script = resolveScript(state.settings.script, place.score, state.settings.characters);
  // While feedback shows for the current question, it's already the last history entry.
  const lastReviewable = history.length - 1 - (feedback && !feedback.late ? 1 : 0);
  const canGoBack = reviewIndex === null ? lastReviewable >= 0 : reviewIndex > 0;
  const reviewing = reviewIndex !== null;
  const reviewed = reviewing ? history[reviewIndex] : undefined;
  // A skipped question looked back at can be answered there and then.
  const answeringSkipped = !!reviewed?.skipped && !feedback;
  const goBack = () => setReviewIndex((i) => (i === null ? lastReviewable : Math.max(0, i - 1)));

  const showFeedback = (correct: boolean, correction?: string, late?: boolean) => {
    feedbackHaptic(correct);
    setFeedback({ correct, correction, late, praise: PRAISE[Math.floor(Math.random() * PRAISE.length)] });
  };

  const onResult = (correct: boolean, correction?: string, given?: string) => {
    answer(exercise.wordIds, correct);
    if (!correct && heartsOn) loseHeart();
    setPlace(answerCurrent(place, correct, correction, given));
    showFeedback(correct, correction);
  };

  const onSkippedResult = (correct: boolean, correction?: string, given?: string) => {
    if (reviewIndex === null) return;
    answer(reviewed!.exercise.wordIds, correct);
    if (!correct && heartsOn) loseHeart();
    setPlace(answerSkipped(place, reviewIndex, correct, correction, given));
    showFeedback(correct, correction, true);
  };

  /** Moves on without answering. She can go back with ← and answer it before the end. */
  const skip = () => {
    if (feedback || reviewing || place.atEnd) return;
    moveOn(skipCurrent(place));
  };

  const finish = (p: LessonPlace) => {
    done.current = true;
    setLessonPlace(id, null);
    const correct = correctCount(p);
    const result = complete({
      kind: ref.kind,
      id: ref.kind === 'practice' ? 'practice' : ref.kind === 'checkpoint' ? `${ref.unit.id}-checkpoint` : ref.lesson.id,
      unitIndex: ref.kind === 'practice' ? undefined : ref.unit.index,
      correct,
      total: originalCount,
      mistakes: p.mistakes,
      skipped: p.skipped.length,
    });
    const activeMs = timer.activeMs();
    log(true, result.starsEarned, correct / Math.max(1, originalCount));
    router.replace({
      pathname: '/lesson/complete',
      params: {
        xp: String(result.xpEarned),
        accuracy: String(Math.round((correct / Math.max(1, originalCount)) * 100)),
        kind: ref.kind,
        passed: result.passed ? '1' : '0',
        skipped: String(p.skipped.length),
        stars: String(result.starsEarned),
        time: String(activeMs),
        ...(result.sticker ? { sticker: result.sticker.sticker.wordId, stickerNew: result.sticker.isNew ? '1' : '0' } : {}),
        ...(result.pageCompleted ? { page: result.pageCompleted } : {}),
        ...(result.newStage !== undefined ? { stage: String(result.newStage) } : {}),
      },
    });
  };

  /** Applies a move; when every question is answered the lesson ends. */
  const moveOn = (p: LessonPlace) => {
    if (isFinished(p)) finish(p);
    else setPlace(p);
  };

  const next = () => {
    const fb = feedback;
    setFeedback(null);
    // Lost the last heart: the lesson ends without credit.
    if (fb && !fb.correct && heartsOn && hearts <= 0) {
      done.current = true;
      setLessonPlace(id, null);
      log(false, 0, firstTryAccuracy());
      router.replace({ pathname: '/lesson/complete', params: { kind: ref.kind, failed: '1' } });
      return;
    }
    if (fb?.late) {
      // Back from answering a skipped question. At the end, a wrong answer added a retry.
      setReviewIndex(null);
      moveOn(place.atEnd ? advance(place) : place);
      return;
    }
    moveOn(advance(place));
  };

  const progress = place.atEnd ? 1 : index / queue.length;

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.top}>
        <Pressable testID="quit" onPress={quit} hitSlop={12} accessibilityLabel="Leave lesson">
          <Ionicons name="close" size={30} color={theme.colors.textMuted} />
        </Pressable>
        <Pressable
          testID="back"
          accessibilityRole="button"
          onPress={goBack}
          disabled={!canGoBack}
          hitSlop={12}
          accessibilityLabel="Previous question"
          style={!canGoBack && styles.disabled}
        >
          <Ionicons name="arrow-back" size={28} color={canGoBack ? theme.colors.text : theme.colors.textMuted} />
        </Pressable>
        <ProgressBar value={progress} />
        <LessonClock elapsedMs={elapsed} />
        {heartsOn ? <StatPill icon="heart" color={theme.colors.heart} value={hearts} /> : null}
        <Pressable
          testID="skip"
          accessibilityRole="button"
          accessibilityLabel="Skip this question"
          onPress={skip}
          disabled={!!feedback || reviewing || place.atEnd}
          hitSlop={12}
          style={[styles.skip, (!!feedback || reviewing || place.atEnd) && styles.disabled]}
        >
          <Text style={styles.skipText}>Skip</Text>
          <Ionicons name="play-skip-forward" size={16} color={theme.colors.textMuted} />
        </Pressable>
      </View>
      {ref.kind === 'checkpoint' ? <Text style={styles.tag}>Checkpoint · score 80% to pass · answer every question</Text> : null}
      {skippedCount > 0 && !place.atEnd ? (
        <Text style={styles.skipWarning} testID="skip-warning">
          {skippedCount} skipped · tap ← to go back and answer {skippedCount === 1 ? 'it' : 'them'}
        </Text>
      ) : null}

      <KeyboardAvoidingView style={styles.body} behavior="padding">
        {/* The current question stays mounted while looking back, so a half-built answer is kept. */}
        <View style={[styles.body, reviewing && styles.hidden]}>
          <ExerciseView
            key={exercise.id}
            exercise={exercise}
            script={script}
            sound={state.settings.sound}
            locked={!!feedback || place.atEnd}
            onResult={onResult}
          />
        </View>
        {reviewing ? (
          <View style={styles.body} testID="review-question">
            <ExerciseView
              key={`review-${reviewIndex}-${reviewed!.skipped ? 'open' : 'done'}`}
              exercise={reviewed!.exercise}
              script={script}
              sound={state.settings.sound}
              locked={!answeringSkipped}
              onResult={answeringSkipped ? onSkippedResult : () => {}}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {feedback && (feedback.late || !reviewing) ? (
        <View
          testID="feedback"
          style={[styles.sheet, { backgroundColor: feedback.correct ? theme.colors.successBg : theme.colors.dangerBg }]}
        >
          <View style={styles.sheetHead}>
            <Ionicons
              name={feedback.correct ? 'checkmark-circle' : 'close-circle'}
              size={30}
              color={feedback.correct ? theme.colors.success : theme.colors.danger}
            />
            <Text style={[styles.sheetTitle, { color: feedback.correct ? theme.colors.success : theme.colors.danger }]}>
              {feedback.correct ? feedback.praise : 'Not quite'}
            </Text>
          </View>
          {!feedback.correct && feedback.correction ? (
            <Text style={styles.correction}>
              Correct answer: <Text style={styles.correctionStrong}>{feedback.correction}</Text>
            </Text>
          ) : null}
          <Button
            testID="continue"
            label="Continue"
            variant={feedback.correct ? 'success' : 'danger'}
            onPress={next}
          />
        </View>
      ) : reviewing ? (
        <View testID="review" style={[styles.sheet, styles.reviewSheet]}>
          <Text style={styles.reviewTag}>
            Looking back · question {reviewIndex! + 1} of {history.length}
          </Text>
          {reviewed!.skipped ? (
            <Text style={styles.correction} testID="review-given">
              You skipped this one. <Text style={styles.correctionStrong}>Answer it now</Text>, then tap Check.
            </Text>
          ) : (
            <>
              <View style={styles.sheetHead}>
                <Ionicons
                  name={reviewed!.correct ? 'checkmark-circle' : 'close-circle'}
                  size={26}
                  color={reviewed!.correct ? theme.colors.success : theme.colors.danger}
                />
                <Text style={styles.correction} testID="review-given">
                  {reviewed!.given ? (
                    <>
                      Your answer: <Text style={styles.correctionStrong}>{reviewed!.given}</Text>
                    </>
                  ) : reviewed!.correct ? (
                    'You got this one right.'
                  ) : (
                    'You got this one wrong.'
                  )}
                </Text>
              </View>
              {!reviewed!.correct && reviewed!.correction ? (
                <Text style={styles.correction}>
                  Correct answer: <Text style={styles.correctionStrong}>{reviewed!.correction}</Text>
                </Text>
              ) : null}
            </>
          )}
          <View style={styles.reviewButtons}>
            <View style={styles.flex}>
              <Button
                testID="review-prev"
                label="← Previous"
                variant="secondary"
                disabled={reviewIndex === 0}
                onPress={() => setReviewIndex((i) => Math.max(0, (i ?? 0) - 1))}
              />
            </View>
            <View style={styles.flex}>
              <Button
                testID="review-next"
                label={reviewIndex! >= lastReviewable ? (place.atEnd ? 'Done' : 'Back to quiz') : 'Next →'}
                onPress={() => setReviewIndex((i) => (i === null || i >= lastReviewable ? null : i + 1))}
              />
            </View>
          </View>
        </View>
      ) : place.atEnd ? (
        <View testID="skipped-left" style={[styles.sheet, styles.reviewSheet]}>
          <Text style={styles.sheetTitle}>
            {skippedCount} skipped {skippedCount === 1 ? 'question' : 'questions'} left
          </Text>
          <Text style={styles.correction}>
            {ref.kind === 'practice'
              ? 'Go back and answer them, or finish now.'
              : `Go back and answer ${skippedCount === 1 ? 'it' : 'them'} to pass this ${ref.kind === 'checkpoint' ? 'unit test' : 'lesson'}. If you finish now, it won't pass.`}
          </Text>
          <Button
            testID="answer-skipped"
            label="Go back and answer"
            onPress={() => setReviewIndex(firstSkippedStep(place))}
          />
          <Button testID="finish-anyway" label="Finish anyway" variant="secondary" onPress={() => finish(place)} />
        </View>
      ) : null}
    </Screen>
  );
}

/** Back to where the lesson was opened from, or home when opened directly (deep link, web refresh). */
function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function Message({ title, detail, onClose }: { title: string; detail?: string; onClose: () => void }) {
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.message}>
        <Text style={styles.messageTitle}>{title}</Text>
        {detail ? <Text style={styles.messageDetail}>{detail}</Text> : null}
        <Button testID="message-ok" label="OK" onPress={onClose} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(3),
    paddingHorizontal: theme.spacing(5),
    paddingTop: theme.spacing(3),
  },
  skip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  skipText: {
    color: theme.colors.textMuted,
    fontWeight: '800',
    fontSize: 15,
  },
  skipWarning: {
    color: theme.colors.skipped,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: theme.spacing(1),
  },
  tag: {
    color: theme.colors.accent,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: theme.spacing(2),
  },
  body: {
    flex: 1,
  },
  // In the layout flow (not overlaid), so the exercise above stays fully scrollable.
  sheet: {
    padding: theme.spacing(5),
    paddingBottom: theme.spacing(8),
    gap: theme.spacing(3),
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(2),
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  correction: {
    color: theme.colors.text,
    fontSize: 16,
  },
  correctionStrong: {
    fontWeight: '800',
  },
  hidden: {
    display: 'none',
  },
  disabled: {
    opacity: 0.35,
  },
  flex: {
    flex: 1,
  },
  reviewSheet: {
    backgroundColor: theme.colors.surface,
  },
  reviewTag: {
    color: theme.colors.accent,
    fontWeight: '800',
    fontSize: 13,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  reviewButtons: {
    flexDirection: 'row',
    gap: theme.spacing(3),
  },
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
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
