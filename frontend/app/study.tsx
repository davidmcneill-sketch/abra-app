import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Eye, EyeOff, MoreVertical, Undo2, Volume2, VolumeX } from 'lucide-react-native';
import Flashcard from '../src/components/Flashcard';
import RatingButtons from '../src/components/RatingButtons';
import { useApp } from '../src/store/AppContext';
import {
  newRecord,
  Rating,
  SM2Record,
} from '../src/store/sm2';
import {
  getCardById,
  getCardIndex,
  getLessonById,
} from '../src/data/dataset';
import { play, prefetchSection } from '../src/audio/audioHelper';
import { colors, fonts, radius, spacing } from '../src/theme';
import { posthog } from '../src/analytics';

type Mode = 'review' | 'learn';

interface QueueItem {
  cardId: string;
  // For session re-insertion: when the card becomes available again (ms epoch).
  availableAt: number;
  // True if this card was first introduced in the current learn session.
  isNewInSession: boolean;
}

const POLL_MS = 1000;

export default function StudyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; lessonId?: string; onlyNew?: string }>();
  const mode = (params.mode as Mode) ?? 'review';
  const lessonId = params.lessonId;
  const onlyNew = params.onlyNew === 'true';

  const {
    records,
    rateCard,
    applyRecord,
    toggleSuspend,
    markLessonCompleteIfDone,
    tutorialComplete,
    finishTutorial,
    autoplay,
    setAutoplayPref,
  } = useApp();
  const autoplayRef = useRef(autoplay);
  autoplayRef.current = autoplay;
  const insets = useSafeAreaInsets();

  // Build initial queue. Lock it once at mount — session is its own world.
  const initialQueue = useMemo<QueueItem[]>(() => {
    const now = Date.now();
    if (mode === 'learn' && lessonId) {
      const lesson = getLessonById(lessonId);
      if (!lesson) return [];
      const items: QueueItem[] = [];
      // "onlyNew" mode (used by the New-card badge flow on completed lessons):
      // queue only the card IDs that have NO SM-2 record at all. Skip everything
      // already in the user's queue regardless of due state.
      if (onlyNew) {
        lesson.cards.forEach((c) => {
          if (!records[c.id]) {
            items.push({ cardId: c.id, availableAt: now, isNewInSession: true });
          }
        });
        return items;
      }
      // For shared cards: skip card IDs that already have an SM-2 record (i.e.
      // already in the user's queue from a previous lesson). Treat as already
      // "seen" for completion purposes.
      lesson.cards.forEach((c) => {
        const existing = records[c.id];
        if (existing && !existing.suspended && existing.firstSeenAt > 0) {
          // Already in user's SM-2 queue from another lesson — skip as a NEW
          // card in this lesson but allow review if due.
          if (existing.dueAt <= now) {
            items.push({ cardId: c.id, availableAt: now, isNewInSession: false });
          }
          return;
        }
        if (existing?.suspended) return;
        items.push({ cardId: c.id, availableAt: now, isNewInSession: true });
      });
      return items;
    }
    // Review mode: every due review/mature/learning card across the whole
    // index whose dueAt has passed.
    const out: QueueItem[] = [];
    getCardIndex().forEach((entry, id) => {
      const rec = records[id];
      if (!rec || rec.suspended || rec.firstSeenAt === 0) return;
      if (
        (rec.status === 'review' ||
          rec.status === 'mature' ||
          rec.status === 'learning') &&
        rec.dueAt <= now
      ) {
        out.push({ cardId: id, availableAt: now, isNewInSession: false });
      }
    });
    return out;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sessionStartTime = useRef(Date.now());

  // Fire session-start events once on mount.
  useEffect(() => {
    if (mode === 'learn' && lessonId) {
      posthog.capture('lesson_started', { lesson_id: lessonId });
    } else if (mode === 'review') {
      posthog.capture('review_session_started', { card_count: initialQueue.length });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Background prefetch audio for the current session's cards.
  useEffect(() => {
    if (mode === 'learn' && lessonId) {
      const lesson = getLessonById(lessonId);
      if (lesson) prefetchSection(lesson.cards.map((c) => c.id));
    } else if (mode === 'review') {
      prefetchSection(initialQueue.map((q) => q.cardId));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [queue, setQueue] = useState<QueueItem[]>(initialQueue);
  const [currentIdx, setCurrentIdx] = useState<number | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [previous, setPrevious] = useState<{
    cardId: string;
    rec: SM2Record | undefined;
    queueSnapshot: QueueItem[];
  } | null>(null);
  const [tutorialStep, setTutorialStep] = useState<number>(
    mode === 'learn' && !tutorialComplete ? 1 : 0
  );

  // Session counts for top progress bar.
  const counts = useMemo(() => {
    let learning = 0;
    let review = 0;
    let newCt = 0;
    queue.forEach((q) => {
      const rec = records[q.cardId];
      if (!rec || rec.firstSeenAt === 0) newCt += 1;
      else if (rec.status === 'learning') learning += 1;
      else review += 1;
    });
    return { learning, review, newCt };
  }, [queue, records]);

  // Pick next index whenever queue or now changes.
  useEffect(() => {
    if (queue.length === 0) {
      setCurrentIdx(null);
      return;
    }
    // Cards available now: availableAt <= now.
    const ready = queue
      .map((q, i) => ({ q, i }))
      .filter(({ q }) => q.availableAt <= now);
    if (ready.length > 0) {
      // Stable order: keep insertion order for determinism.
      setCurrentIdx(ready[0].i);
      return;
    }
    // No cards ready yet — but per spec: when all remaining session cards are
    // waiting on short intervals, present them immediately as a wrap-up batch.
    // Pick the soonest-due card and serve it now.
    let bestI = 0;
    let bestT = queue[0].availableAt;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].availableAt < bestT) {
        bestT = queue[i].availableAt;
        bestI = i;
      }
    }
    setCurrentIdx(bestI);
  }, [queue, now]);

  // Reset flip whenever current card changes.
  const currentCardId =
    currentIdx !== null ? queue[currentIdx]?.cardId : null;
  useEffect(() => {
    setFlipped(false);
  }, [currentCardId]);

  // Close menu when card changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [currentCardId]);

  // Autoplay: patient cards (Spanish front) play when the card appears face-up;
  // provider cards (Spanish back) play on flip to back.
  useEffect(() => {
    if (!currentCardId) return;
    const c = getCardById(currentCardId);
    if (!c) return;
    const isPatient = c.type === 'patient' || c.type === 'patient_response';
    if (isPatient && autoplayRef.current) play(currentCardId);
  }, [currentCardId]);

  useEffect(() => {
    if (!flipped || !currentCardId) return;
    const c = getCardById(currentCardId);
    if (!c) return;
    const isPatient = c.type === 'patient' || c.type === 'patient_response';
    if (!isPatient && autoplayRef.current) play(currentCardId);
  }, [flipped, currentCardId]);

  // Tick.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), POLL_MS);
    return () => clearInterval(id);
  }, []);

  // After session ends, mark lesson complete if applicable.
  const sessionEnded =
    currentIdx === null ||
    queue.length === 0 ||
    !queue[currentIdx];
  const sessionEndedRef = useRef(false);
  useEffect(() => {
    if (sessionEnded && !sessionEndedRef.current) {
      sessionEndedRef.current = true;
      if (mode === 'learn' && lessonId) {
        markLessonCompleteIfDone(lessonId);
      }
      if (mode === 'review') {
        posthog.capture('review_session_completed', {
          card_count: initialQueue.length,
          duration_seconds: Math.round((Date.now() - sessionStartTime.current) / 1000),
        });
      }
    }
  }, [sessionEnded, mode, lessonId, markLessonCompleteIfDone]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRate = useCallback(
    (rating: Rating) => {
      if (currentIdx === null) return;
      const item = queue[currentIdx];
      if (!item) return;
      const cardId = item.cardId;
      const cur = records[cardId] ?? newRecord(cardId, Date.now());

      // Force the card to face-front state in the SAME commit as the queue
      // mutation, so the incoming card never renders with the previous card's
      // flipped=true state (which would briefly expose the answer).
      setFlipped(false);

      // Snapshot for undo BEFORE mutation.
      setPrevious({
        cardId,
        rec: records[cardId] ? { ...records[cardId] } : undefined,
        queueSnapshot: queue.slice(),
      });

      const next = rateCard(cardId, rating);
      const ratedEntry = getCardIndex().get(cardId);
      posthog.capture('card_rated', {
        rating,
        card_id: cardId,
        card_english: ratedEntry?.card.english ?? null,
        card_type: ratedEntry?.card.type ?? null,
        lesson_id: ratedEntry?.occurrences[0]?.lessonId ?? null,
      });

      // Decide if card stays in active session.
      // Stays if: rating put it back to learning, or rating is again on a
      // graduated card (lapsed → learning).
      setQueue((prev) => {
        const newQueue = prev.slice();
        // Remove current card.
        newQueue.splice(currentIdx, 1);
        if (next.status === 'learning') {
          // Re-add with availableAt = next.dueAt
          newQueue.push({
            cardId,
            availableAt: next.dueAt,
            isNewInSession: item.isNewInSession,
          });
        }
        return newQueue;
      });

      // After mutation, currentIdx will be recomputed by effect.
      // Tutorial step progression on first card flow:
      if (tutorialStep === 2 || tutorialStep === 3) {
        // After rating in tutorial, advance to step 4.
        setTutorialStep(4);
      }
    },
    [currentIdx, queue, records, rateCard, tutorialStep]
  );

  // Mark lesson complete whenever all cards are seen (re-evaluated on every
  // records change so it never misses the final rating commit).
  useEffect(() => {
    if (mode === 'learn' && lessonId) {
      markLessonCompleteIfDone(lessonId);
    }
  }, [records, mode, lessonId, markLessonCompleteIfDone]);

  // Auto-advance tutorial step 2 → 3 after a brief delay.
  useEffect(() => {
    if (tutorialStep !== 2) return;
    const id = setTimeout(() => {
      setTutorialStep((s) => (s === 2 ? 3 : s));
    }, 2500);
    return () => clearTimeout(id);
  }, [tutorialStep]);

  const handleFlip = useCallback(() => {
    if (flipped) return;
    setFlipped(true);
    if (tutorialStep === 1) setTutorialStep(2);
  }, [flipped, tutorialStep]);

  const handleSuspend = useCallback(() => {
    if (currentIdx === null) return;
    const item = queue[currentIdx];
    if (!item) return;
    toggleSuspend(item.cardId);
    const entry = getCardIndex().get(item.cardId);
    if (entry) {
      posthog.capture('card_suspended', {
        card_id: item.cardId,
        card_english: entry.card.english,
        card_type: entry.card.type,
        lesson_id: entry.occurrences[0]?.lessonId ?? null,
      });
    }
    // Remove from session immediately.
    setQueue((prev) => prev.filter((_, i) => i !== currentIdx));
    setPrevious(null);
  }, [currentIdx, queue, toggleSuspend]);

  const handleUndo = useCallback(() => {
    if (!previous) return;
    if (previous.rec) {
      applyRecord(previous.rec);
    } else {
      applyRecord(newRecord(previous.cardId, Date.now()));
    }
    setQueue(previous.queueSnapshot);
    setPrevious(null);
    setFlipped(false);
  }, [previous, applyRecord]);

  const exit = useCallback(() => {
    router.back();
  }, [router]);

  // Acknowledge tutorial step dismissals.
  const acknowledgeTutorial = useCallback(() => {
    if (tutorialStep === 4) {
      setTutorialStep(5);
    } else if (tutorialStep === 5) {
      setTutorialStep(6);
    } else if (tutorialStep === 6) {
      setTutorialStep(0);
      finishTutorial();
    }
  }, [tutorialStep, finishTutorial]);

  if (sessionEnded) {
    // Single end-of-session screen — covers both empty-from-start and
    // queue-drained-after-rating cases.
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']} testID="study-screen">
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Session complete</Text>
          <Text style={styles.emptySub}>
            {mode === 'learn'
              ? 'Lesson finished — come back tomorrow for review.'
              : 'Reviews are done for now.'}
          </Text>
          <Pressable
            onPress={() => router.replace('/(tabs)/learn')}
            style={styles.cta}
            testID="session-done"
          >
            <Text style={styles.ctaLabel}>Done</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const currentItem = queue[currentIdx as number];
  const card = currentItem ? getCardById(currentItem.cardId) : null;
  if (!card || !currentItem) return null;
  const rec =
    records[card.id] ?? newRecord(card.id, Date.now());

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="study-screen">
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={exit} hitSlop={12} testID="study-close">
          <Ionicons name="close" size={24} color={colors.inkSoft} />
        </Pressable>
        <View style={styles.progressBar}>
          <Counter color={colors.inkFaint} value={counts.newCt} label="New" />
          <Counter color={colors.hardInk} value={counts.learning} label="Learning" />
          <Counter color={colors.terracotta} value={counts.review} label="Review" />
        </View>
        <Pressable
          onPress={() => setMenuOpen((o) => !o)}
          hitSlop={12}
          testID="study-menu-btn"
        >
          <MoreVertical size={20} color={colors.inkMuted} />
        </Pressable>
      </View>

      {/* Three-dot dropdown — positioned absolute below header */}
      {menuOpen && (
        <>
          <Pressable
            style={styles.menuBackdrop}
            onPress={() => setMenuOpen(false)}
            testID="study-menu-backdrop"
          />
          <View style={styles.menuDropdown}>
            <Pressable
              style={styles.menuRow}
              onPress={() => { setMenuOpen(false); handleSuspend(); }}
              testID="menu-suspend"
            >
              {rec.suspended
                ? <EyeOff size={16} color={colors.inkSoft} />
                : <Eye size={16} color={colors.inkSoft} />}
              <Text style={styles.menuRowLabel}>
                {rec.suspended ? 'Suspended' : 'Suspend'}
              </Text>
            </Pressable>
            <View style={styles.menuDivider} />
            <Pressable
              style={styles.menuRow}
              onPress={() => { setMenuOpen(false); setAutoplayPref(!autoplay); }}
              testID="menu-autoplay"
            >
              {autoplay
                ? <Volume2 size={16} color={colors.inkSoft} />
                : <VolumeX size={16} color={colors.inkSoft} />}
              <Text style={styles.menuRowLabel}>
                {autoplay ? 'Autoplay on' : 'Autoplay off'}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      {/* Card */}
      <View style={styles.cardArea}>
        <Flashcard
          card={card}
          flipped={flipped}
          onTapToFlip={handleFlip}
          onAgain={() => flipped && handleRate('again')}
          onGood={() => flipped && handleRate('good')}
          onLongPress={handleSuspend}
          onPlayAudio={() => play(card.id)}
        />
      </View>

      {/* Undo — below card, left-aligned, only when previous exists */}
      {previous && (
        <Pressable onPress={handleUndo} hitSlop={12} style={styles.undoBtn} testID="undo-btn">
          <Undo2 size={18} color={colors.inkMuted} />
        </Pressable>
      )}

      {/* Rating buttons — always visible */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + spacing.md }]}>
        <RatingButtons
          record={rec}
          onRate={(r) => {
            if (!flipped) {
              setFlipped(true);
              if (tutorialStep === 1) setTutorialStep(2);
              return;
            }
            handleRate(r);
          }}
        />
      </View>

      {/* Tutorial overlays */}
      {tutorialStep > 0 && (
        <TutorialOverlay
          step={tutorialStep}
          onAcknowledge={acknowledgeTutorial}
        />
      )}
    </SafeAreaView>
  );
}

function Counter({ color, value, label }: { color: string; value: number; label: string }) {
  return (
    <View style={styles.counter}>
      <View style={[styles.counterDot, { backgroundColor: color }]} />
      <Text style={styles.counterValue}>{value}</Text>
      <Text style={styles.counterLabel}>{label}</Text>
    </View>
  );
}

function TutorialOverlay({
  step,
  onAcknowledge,
}: {
  step: number;
  onAcknowledge: () => void;
}) {
  const insets = useSafeAreaInsets();

  // Step 5: undo tooltip — bottom-left, above undo button, downward caret
  if (step === 5) {
    return (
      <Pressable
        onPress={onAcknowledge}
        style={[styles.tutorialWrap, styles.tutorialDim]}
        testID="tutorial-5"
      >
        <View style={[styles.anchoredBubble, { bottom: insets.bottom + 120, left: spacing.md }]}>
          <View style={styles.tutorialBubble}>
            <Text style={styles.tutorialText}>Made a mistake? Tap to go back to the last card.</Text>
          </View>
          <View style={styles.caretDown} />
        </View>
      </Pressable>
    );
  }

  // Step 6: suspend tooltip — centered, references the three-dot menu on the card back
  if (step === 6) {
    return (
      <Pressable
        onPress={onAcknowledge}
        style={[styles.tutorialWrap, styles.tutorialDim]}
        testID="tutorial-6"
      >
        <View style={[styles.tutorialAlign, { justifyContent: 'flex-start', paddingTop: 90 }]}>
          <View style={styles.tutorialBubble}>
            <Text style={styles.tutorialText}>
              {"Tap ⋮ in the top corner to suspend a card or turn audio on. Tap the speaker on a card to hear it again."}
            </Text>
            <Text style={styles.tutorialHint}>Tap to dismiss</Text>
          </View>
        </View>
      </Pressable>
    );
  }

  // Steps 1–4: existing behavior unchanged
  const messages: Record<number, { text: string; align: 'top' | 'middle' | 'bottom' }> = {
    1: { text: 'Tap the card to reveal the Spanish.', align: 'top' },
    2: { text: 'Rate how well you knew it — be honest.', align: 'bottom' },
    3: { text: 'Or tap the left side of the card for Again.', align: 'top' },
    4: { text: "Cards you've studied will appear in Review each day.", align: 'bottom' },
  };
  const m = messages[step];
  if (!m) return null;
  // For steps 1-3 we let touches pass through so the user can perform the
  // action being suggested. Only step 4 dims and intercepts.
  const blocking = step === 4;
  return (
    <Pressable
      onPress={() => {
        if (step === 4) onAcknowledge();
      }}
      pointerEvents={blocking ? 'auto' : 'box-none'}
      style={[
        styles.tutorialWrap,
        blocking ? styles.tutorialDim : styles.tutorialClear,
      ]}
      testID={`tutorial-${step}`}
    >
      <View
        pointerEvents="box-none"
        style={[
          styles.tutorialAlign,
          m.align === 'top' && { justifyContent: 'flex-start', paddingTop: 90 },
          m.align === 'middle' && { justifyContent: 'center' },
          m.align === 'bottom' && { justifyContent: 'flex-end', paddingBottom: 180 },
        ]}
      >
        <View style={styles.tutorialBubble}>
          <Text style={styles.tutorialText}>{m.text}</Text>
          {step === 4 && <Text style={styles.tutorialHint}>Tap to dismiss</Text>}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  progressBar: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  counterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  counterValue: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.ink,
  },
  counterLabel: {
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.inkMuted,
  },
  cardArea: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    justifyContent: 'center',
  },
  bottomBar: {
    paddingTop: spacing.md,
  },
  undoBtn: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    alignSelf: 'flex-start',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  emptyTitle: {
    fontFamily: fonts.bold,
    fontSize: 26,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  emptySub: {
    fontFamily: fonts.regular,
    color: colors.inkMuted,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  cta: {
    backgroundColor: colors.terracotta,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
  },
  ctaLabel: {
    fontFamily: fonts.semibold,
    color: '#fff',
    fontSize: 15,
  },
  tutorialWrap: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 50,
  },
  tutorialDim: { backgroundColor: 'rgba(20,12,4,0.55)' },
  tutorialClear: { backgroundColor: 'transparent' },
  tutorialAlign: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
  },
  tutorialBubble: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    maxWidth: 320,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  tutorialText: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ink,
    textAlign: 'center',
    lineHeight: 22,
  },
  tutorialHint: {
    fontFamily: fonts.italic,
    color: colors.inkFaint,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
  },
  anchoredBubble: {
    position: 'absolute',
    maxWidth: 240,
  },
  caretDown: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#fff',
    marginLeft: 12,
  },
  caretUp: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#fff',
    alignSelf: 'flex-end' as const,
    marginRight: 12,
  },
  menuBackdrop: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 39,
  },
  menuDropdown: {
    position: 'absolute',
    top: 44,
    right: spacing.md,
    backgroundColor: colors.cardBg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 8,
    minWidth: 168,
    zIndex: 40,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    gap: spacing.sm,
  },
  menuRowLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.divider,
    marginHorizontal: spacing.sm,
  },
});
