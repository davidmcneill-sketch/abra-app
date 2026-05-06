// SM-2 algorithm following Anki defaults.
// Learning steps: Again 1m, Hard 5m, Good 10m, Easy 4d (graduates immediately).
// Graduating from learning (Good after final step): interval = 1 day, ease = 2.5.
// Easy from learning: interval = 4 days, ease = 2.5.
// Mature when interval >= 21 days.

export type SM2Status = 'new' | 'learning' | 'review' | 'mature';
export type Rating = 'again' | 'hard' | 'good' | 'easy';

export interface SM2Record {
  id: string;
  status: SM2Status;
  // For learning cards: stepIdx points into LEARNING_STEPS_MIN (0..2). After
  // graduation, ivlDays > 0 and stepIdx is unused.
  stepIdx: number;
  // Days for graduated cards. 0 while in learning.
  ivlDays: number;
  // Minutes for learning steps (used to compute due time).
  ivlMinutes: number;
  ease: number;
  lapses: number;
  reps: number;
  // Wall-clock ms when this card next becomes due.
  dueAt: number;
  // First time the user saw this card (ms).
  firstSeenAt: number;
  lastReviewedAt: number;
  suspended: boolean;
}

export const LEARNING_STEPS_MIN = [1, 5, 10] as const;
export const MATURE_DAYS = 21;
export const STARTING_EASE = 2.5;
export const MIN_EASE = 1.3;
export const EASY_GRADUATING_DAYS = 4;
export const GOOD_GRADUATING_DAYS = 1;

// Graduated cards (interval >= 1 day) are due at 4am on the calendar day that
// is `daysAhead` days from `now`. This avoids the "rate at 11pm → due at 11pm
// next day" problem so a daily review sits comfortably before the user's
// morning.
function dueAtDays(now: number, daysAhead: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + daysAhead);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function newRecord(id: string, now: number): SM2Record {
  return {
    id,
    status: 'new',
    stepIdx: 0,
    ivlDays: 0,
    ivlMinutes: 0,
    ease: STARTING_EASE,
    lapses: 0,
    reps: 0,
    dueAt: now,
    firstSeenAt: 0,
    lastReviewedAt: 0,
    suspended: false,
  };
}

// Compute the projected next interval label without mutating state.
// Returns a short label like "1m", "10m", "4d", "12d".
export function projectInterval(rec: SM2Record, rating: Rating): string {
  const next = applyRating(rec, rating, Date.now(), { dryRun: true });
  if (next.status === 'learning' || next.status === 'new') {
    return `${next.ivlMinutes}m`;
  }
  // graduated
  const days = next.ivlDays;
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${Math.round(days / 365)}y`;
}

interface ApplyOpts {
  dryRun?: boolean;
}

export function applyRating(
  recIn: SM2Record,
  rating: Rating,
  now: number,
  opts: ApplyOpts = {}
): SM2Record {
  const rec = { ...recIn };

  // Was the card already in graduated review state?
  const wasGraduated = rec.status === 'review' || rec.status === 'mature';

  if (!opts.dryRun) {
    rec.reps += 1;
    rec.lastReviewedAt = now;
    if (rec.firstSeenAt === 0) rec.firstSeenAt = now;
  }

  if (!wasGraduated) {
    // In learning queue (or brand new). Each rating maps to its labeled
    // interval. Card stays in learning for Again/Hard/Good. Easy graduates.
    // Good from the final learning step graduates with 1d interval.
    if (rating === 'again') {
      rec.stepIdx = 0;
      rec.ivlMinutes = LEARNING_STEPS_MIN[0]; // 1m
      rec.ivlDays = 0;
      rec.status = 'learning';
      rec.dueAt = now + rec.ivlMinutes * 60 * 1000;
    } else if (rating === 'hard') {
      rec.stepIdx = 1;
      rec.ivlMinutes = LEARNING_STEPS_MIN[1]; // 5m
      rec.ivlDays = 0;
      rec.status = 'learning';
      rec.dueAt = now + rec.ivlMinutes * 60 * 1000;
    } else if (rating === 'good') {
      // From any pre-final step: jump to the final learning step (10m).
      // From the final step: graduate to 1 day.
      const wasOnFinalStep = rec.stepIdx >= LEARNING_STEPS_MIN.length - 1;
      if (wasOnFinalStep) {
        rec.status = 'review';
        rec.ivlDays = GOOD_GRADUATING_DAYS;
        rec.ivlMinutes = 0;
        rec.ease = STARTING_EASE;
        rec.dueAt = dueAtDays(now, rec.ivlDays);
        rec.stepIdx = 0;
      } else {
        rec.stepIdx = LEARNING_STEPS_MIN.length - 1;
        rec.ivlMinutes = LEARNING_STEPS_MIN[rec.stepIdx]; // 10m
        rec.ivlDays = 0;
        rec.status = 'learning';
        rec.dueAt = now + rec.ivlMinutes * 60 * 1000;
      }
    } else if (rating === 'easy') {
      // Easy graduates immediately to 4d.
      rec.status = 'review';
      rec.ivlDays = EASY_GRADUATING_DAYS;
      rec.ivlMinutes = 0;
      rec.ease = STARTING_EASE;
      rec.dueAt = dueAtDays(now, rec.ivlDays);
      rec.stepIdx = 0;
    }
    return rec;
  }

  // Graduated review card.
  if (rating === 'again') {
    rec.lapses += 1;
    rec.ease = Math.max(MIN_EASE, rec.ease - 0.2);
    rec.status = 'learning';
    rec.stepIdx = 0;
    rec.ivlMinutes = LEARNING_STEPS_MIN[0];
    rec.ivlDays = 0;
    rec.dueAt = now + rec.ivlMinutes * 60 * 1000;
  } else if (rating === 'hard') {
    rec.ease = Math.max(MIN_EASE, rec.ease - 0.15);
    const nextDays = Math.max(1, Math.round(rec.ivlDays * 1.2));
    rec.ivlDays = nextDays;
    rec.ivlMinutes = 0;
    rec.status = nextDays >= MATURE_DAYS ? 'mature' : 'review';
    rec.dueAt = dueAtDays(now, nextDays);
  } else if (rating === 'good') {
    const nextDays = Math.max(1, Math.round(rec.ivlDays * rec.ease));
    rec.ivlDays = nextDays;
    rec.ivlMinutes = 0;
    rec.status = nextDays >= MATURE_DAYS ? 'mature' : 'review';
    rec.dueAt = dueAtDays(now, nextDays);
  } else if (rating === 'easy') {
    rec.ease = rec.ease + 0.15;
    const nextDays = Math.max(
      1,
      Math.round(rec.ivlDays * rec.ease * 1.3)
    );
    rec.ivlDays = nextDays;
    rec.ivlMinutes = 0;
    rec.status = nextDays >= MATURE_DAYS ? 'mature' : 'review';
    rec.dueAt = dueAtDays(now, nextDays);
  }

  return rec;
}

export function timeUntilDueLabel(rec: SM2Record, now: number): string {
  if (rec.suspended) return 'Suspended';
  if (rec.status === 'new' || rec.firstSeenAt === 0) return 'Unseen';
  const ms = rec.dueAt - now;
  if (ms <= 0) return 'Due now';
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.round(days / 365)}y`;
}

export function statusLabel(rec: SM2Record): string {
  if (rec.suspended) return 'Suspended';
  if (rec.status === 'new' || rec.firstSeenAt === 0) return 'Unseen';
  if (rec.status === 'learning') return 'Learning';
  if (rec.status === 'mature') return 'Mature';
  return 'Review';
}
