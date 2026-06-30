import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getAllLessons, getCardById, getDataset, getCardIndex, setCustomCards as setCustomCardsInDataset } from '../data/dataset';
import { CustomCard, Lesson, RawCard } from '../data/types';
import { applyRating, newRecord, Rating, SM2Record, statusLabel } from './sm2';
import { Storage, todayKey, runMigration } from './storage';
import { posthog } from '../analytics';

interface ProgressTotals {
  unseen: number;
  learning: number;
  review: number;
  mature: number;
  suspended: number;
}

interface AppCtxValue {
  ready: boolean;
  records: Record<string, SM2Record>;
  lessonComplete: Record<string, boolean>;
  introComplete: boolean;
  onboardingComplete: boolean;
  tutorialComplete: boolean;
  profileType: string | null;
  streakCount: number;
  longestStreak: number;
  cardsToday: number;
  // counts:
  reviewsDue: number;
  reviewsDueTomorrow: number;
  totals: ProgressTotals;
  // Lessons that are marked complete but whose JSON definition has gained a
  // card since the user last studied (the card has no SM-2 record yet).
  lessonsWithNewCards: Set<string>;
  // True when any of the 16 intro lessons has new cards.
  introHasNewCards: boolean;

  customCards: CustomCard[];
  addCustomCard: (card: CustomCard) => Promise<void>;

  autoplay: boolean;
  setAutoplayPref: (v: boolean) => Promise<void>;

  // mutations:
  setProfile: (p: string) => Promise<void>;
  finishOnboarding: () => Promise<void>;
  finishTutorial: () => Promise<void>;
  resetAll: () => Promise<void>;

  // SM-2 ops:
  rateCard: (cardId: string, rating: Rating) => SM2Record;
  applyRecord: (rec: SM2Record) => Promise<void>;
  ensureRecord: (cardId: string) => SM2Record;
  toggleSuspend: (cardId: string) => Promise<void>;
  markLessonCompleteIfDone: (lessonId: string) => Promise<void>;
  // Read-only refresh: re-read AsyncStorage into state. Does not mutate any
  // SM-2 record, interval, ease factor, or completion flag — purely refreshes
  // what the UI displays.
  reloadFromStorage: () => Promise<void>;
}

const AppCtx = createContext<AppCtxValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [records, setRecords] = useState<Record<string, SM2Record>>({});
  const [lessonComplete, setLessonComplete] = useState<Record<string, boolean>>({});
  const [introComplete, setIntroComplete] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [tutorialComplete, setTutorialComplete] = useState(false);
  const [profileType, setProfileType] = useState<string | null>(null);
  const [streakCount, setStreakCount] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [cardsToday, setCardsToday] = useState(0);
  const [customCards, setCustomCards] = useState<CustomCard[]>([]);
  const [autoplay, setAutoplay] = useState(false);
  const [, forceTick] = useState(0);

  // Periodically retick so due labels stay fresh.
  useEffect(() => {
    const id = setInterval(() => forceTick((x) => x + 1), 30000);
    return () => clearInterval(id);
  }, []);

  // Initial load.
  useEffect(() => {
    (async () => {
      const ds = getDataset();
      await runMigration(ds.meta.dataVersion);

      const [recs, lc, ic, oc, tc, prof, streak, longest, cc, userId, ap] = await Promise.all([
        Storage.getAllSM2(),
        Storage.getLessonComplete(),
        Storage.getIntroComplete(),
        Storage.getOnboardingComplete(),
        Storage.getTutorialComplete(),
        Storage.getProfile(),
        Storage.getStreak(),
        Storage.getLongestStreak(),
        Storage.getCustomCards(),
        Storage.getUserId(),
        Storage.getAutoplay(),
      ]);
      setRecords(recs);
      setLessonComplete(lc);
      setIntroComplete(ic);
      setOnboardingComplete(oc);
      setTutorialComplete(tc);
      setProfileType(prof);
      setStreakCount(streak.count);
      setLongestStreak(Math.max(longest, streak.count));
      setCardsToday(streak.lastDay === todayKey() ? streak.cardsToday : 0);
      setCustomCards(cc);
      setCustomCardsInDataset(cc);
      setAutoplay(ap);
      if (oc && prof) {
        posthog.identify(userId, { role: prof });
      }
      setReady(true);
    })();
  }, []);

  const ensureRecord = useCallback((cardId: string): SM2Record => {
    if (records[cardId]) return records[cardId];
    return newRecord(cardId, Date.now());
  }, [records]);

  const persistRecords = useRef<Record<string, SM2Record>>({});
  persistRecords.current = records;
  const lessonCompleteRef = useRef<Record<string, boolean>>({});
  lessonCompleteRef.current = lessonComplete;

  const applyRecord = useCallback(async (rec: SM2Record) => {
    setRecords((prev) => {
      const next = { ...prev, [rec.id]: rec };
      Storage.setAllSM2(next);
      return next;
    });
  }, []);

  const rateCard = useCallback((cardId: string, rating: Rating): SM2Record => {
    const now = Date.now();
    const cur = records[cardId] ?? newRecord(cardId, now);
    const next = applyRating(cur, rating, now);
    setRecords((prev) => {
      const updated = { ...prev, [cardId]: next };
      Storage.setAllSM2(updated);
      return updated;
    });

    // Streak update (any rating counts as a study action).
    (async () => {
      const today = todayKey();
      const s = await Storage.getStreak();
      let newCount = s.count;
      let newToday = s.cardsToday;
      if (s.lastDay !== today) {
        // is yesterday?
        const y = new Date();
        y.setDate(y.getDate() - 1);
        const yKey = todayKey(y);
        if (s.lastDay === yKey) newCount = s.count + 1;
        else newCount = 1;
        newToday = 1;
      } else {
        newToday = s.cardsToday + 1;
        if (newCount === 0) newCount = 1;
      }
      await Storage.setStreak({ count: newCount, lastDay: today, cardsToday: newToday });
      setStreakCount(newCount);
      setCardsToday(newToday);
      setLongestStreak((prev) => {
        if (newCount > prev) {
          Storage.setLongestStreak(newCount);
          return newCount;
        }
        return prev;
      });

      const MILESTONES = [3, 7, 14, 30];
      if (MILESTONES.includes(newCount) && newCount > s.count) {
        posthog.capture('streak_milestone', { day: newCount });
      }
    })();

    return next;
  }, [records]);

  const addCustomCard = useCallback(async (card: CustomCard) => {
    setCustomCards((prev) => {
      const updated = [...prev, card];
      Storage.setCustomCards(updated);
      setCustomCardsInDataset(updated);
      return updated;
    });
    setRecords((prev) => {
      if (prev[card.id]) return prev;
      const now = Date.now();
      const rec = {
        ...newRecord(card.id, now),
        status: 'review' as const,
        ivlDays: 1,
        firstSeenAt: now,
        dueAt: now,
      };
      const updated = { ...prev, [card.id]: rec };
      Storage.setAllSM2(updated);
      return updated;
    });
  }, []);

  const toggleSuspend = useCallback(async (cardId: string) => {
    setRecords((prev) => {
      const cur = prev[cardId] ?? newRecord(cardId, Date.now());
      const next = { ...cur, suspended: !cur.suspended };
      const updated = { ...prev, [cardId]: next };
      Storage.setAllSM2(updated);
      return updated;
    });
  }, []);

  const markLessonCompleteIfDone = useCallback(async (lessonId: string) => {
    const lessons = getAllLessons();
    const lesson = lessons.find((l) => l.id === lessonId);
    if (!lesson) return;
    // Always read the latest records and lessonComplete via refs to avoid
    // stale-closure bugs when this fires from a study-screen effect.
    const latestRecords = persistRecords.current;
    const latestLC = lessonCompleteRef.current;
    const allSeen = lesson.cards.every((c) => {
      const r = latestRecords[c.id];
      return !!r;
    });
    if (!allSeen) return;
    if (latestLC[lessonId]) return;
    const nextLC = { ...latestLC, [lessonId]: true };
    setLessonComplete(nextLC);
    await Storage.setLessonComplete(nextLC);
    posthog.capture('lesson_completed', { lesson_id: lessonId });

    // Check intro complete.
    const introIds = getDataset().intro.lessons.map((l) => l.id);
    const introDone = introIds.every((id) => nextLC[id]);
    if (introDone && !introComplete) {
      setIntroComplete(true);
      await Storage.setIntroComplete(true);
      posthog.capture('intro_path_completed');
    }
  }, [introComplete]);

  const setAutoplayPref = useCallback(async (v: boolean) => {
    setAutoplay(v);
    await Storage.setAutoplay(v);
  }, []);

  const setProfile = useCallback(async (p: string) => {
    setProfileType(p);
    await Storage.setProfile(p);
  }, []);

  const finishOnboarding = useCallback(async () => {
    setOnboardingComplete(true);
    await Storage.setOnboardingComplete(true);
  }, []);

  const finishTutorial = useCallback(async () => {
    setTutorialComplete(true);
    await Storage.setTutorialComplete(true);
  }, []);

  const resetAll = useCallback(async () => {
    await Storage.resetAll();
    setRecords({});
    setLessonComplete({});
    setIntroComplete(false);
    setOnboardingComplete(false);
    setTutorialComplete(false);
    setProfileType(null);
    setStreakCount(0);
    setLongestStreak(0);
    setCardsToday(0);
    setCustomCards([]);
    setCustomCardsInDataset([]);
  }, []);

  // Read-only refresh: pulls the latest SM-2 records (and streak metadata)
  // from AsyncStorage and feeds them into state. Does NOT modify, recompute,
  // or persist any record, interval, ease factor, or completion flag.
  const reloadFromStorage = useCallback(async () => {
    const recs = await Storage.getAllSM2();
    setRecords(recs);
    const streak = await Storage.getStreak();
    setStreakCount(streak.count);
    setCardsToday(streak.lastDay === todayKey() ? streak.cardsToday : 0);
  }, []);

  // Derived counts.
  const { reviewsDue, reviewsDueTomorrow, totals } = useMemo(() => {
    const now = Date.now();
    const endOfToday = (() => {
      const d = new Date();
      d.setHours(23, 59, 59, 999);
      return d.getTime();
    })();
    const endOfTomorrow = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(23, 59, 59, 999);
      return d.getTime();
    })();

    let reviewsDue = 0;
    let reviewsDueTomorrow = 0;
    const totals: ProgressTotals = { unseen: 0, learning: 0, review: 0, mature: 0, suspended: 0 };

    const cardIndex = getCardIndex();
    cardIndex.forEach((entry, id) => {
      const rec = records[id];
      if (rec?.suspended) {
        totals.suspended += 1;
        return;
      }
      if (!rec || rec.firstSeenAt === 0) {
        totals.unseen += 1;
        return;
      }
      if (rec.status === 'learning') totals.learning += 1;
      else if (rec.status === 'mature') totals.mature += 1;
      else totals.review += 1;

      // Count for "due" review/mature/learning cards whose dueAt has passed
      // (or is within tomorrow). Learning cards are included so cards stuck
      // on short intervals can't disappear from the Review queue.
      if (
        rec.status === 'review' ||
        rec.status === 'mature' ||
        rec.status === 'learning'
      ) {
        if (rec.dueAt <= now) reviewsDue += 1;
        else if (rec.dueAt <= endOfTomorrow) reviewsDueTomorrow += 1;
      }
    });

    return { reviewsDue, reviewsDueTomorrow, totals };
  }, [records]);

  // Detect "new cards in a completed lesson": any card ID present in the
  // current JSON definition that has no SM-2 record yet. Scans every lesson
  // marked complete in AsyncStorage (intro + library). Runs on app start
  // (when records/lessonComplete first load) and whenever those change so
  // the badge clears as soon as the user introduces the new cards via the
  // study session.
  const { lessonsWithNewCards, introHasNewCards } = useMemo(() => {
    const ds = getDataset();
    const setLs = new Set<string>();
    let introHas = false;

    const scan = (lesson: Lesson, isIntro: boolean) => {
      if (!lessonComplete[lesson.id]) return;
      const hasNew = lesson.cards.some((c) => !records[c.id]);
      if (hasNew) {
        setLs.add(lesson.id);
        if (isIntro) introHas = true;
      }
    };

    ds.intro.lessons.forEach((l) => scan(l, true));
    ds.library.categories.forEach((cat) =>
      cat.sections.forEach((sec) =>
        sec.lessons.forEach((l) => scan(l, false))
      )
    );

    return { lessonsWithNewCards: setLs, introHasNewCards: introHas };
  }, [records, lessonComplete]);

  const value: AppCtxValue = {
    ready,
    records,
    lessonComplete,
    introComplete,
    onboardingComplete,
    tutorialComplete,
    profileType,
    streakCount,
    longestStreak,
    cardsToday,
    reviewsDue,
    reviewsDueTomorrow,
    totals,
    lessonsWithNewCards,
    introHasNewCards,
    customCards,
    addCustomCard,
    autoplay,
    setAutoplayPref,
    setProfile,
    finishOnboarding,
    finishTutorial,
    resetAll,
    rateCard,
    applyRecord,
    ensureRecord,
    toggleSuspend,
    markLessonCompleteIfDone,
    reloadFromStorage,
  };

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error('AppProvider missing');
  return v;
}

export function useNextDueLessonForLearn(): Lesson | null {
  const { lessonComplete, introComplete } = useApp();
  const ds = getDataset();
  if (!introComplete) {
    for (const l of ds.intro.lessons) {
      if (!lessonComplete[l.id]) return l;
    }
    return null;
  }
  // Library order — first incomplete lesson in first non-coming_soon category/section.
  for (const cat of ds.library.categories) {
    if (cat.coming_soon) continue;
    for (const sec of cat.sections) {
      if (sec.coming_soon) continue;
      for (const l of sec.lessons) {
        if (!lessonComplete[l.id]) return l;
      }
    }
  }
  return null;
}

export function getCardOrThrow(id: string): RawCard {
  const c = getCardById(id);
  if (!c) throw new Error(`card ${id} not found`);
  return c;
}

export function describeStatus(rec: SM2Record): string {
  return statusLabel(rec);
}
