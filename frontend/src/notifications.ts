/**
 * Abra daily push notification logic.
 *
 * Scheduling strategy: one-shot DATE trigger. The notification is cancelled and
 * rescheduled (with fresh review count + streak) every time the app goes to
 * background or foreground, so the content stays accurate at 7 AM.
 *
 * Four cases (see spec):
 *   1. streak == 0 AND reviews > 0  → "Start your streak today! X reviews due."
 *   2. streak >= 1 AND reviews > 0  → "Don't break your X day streak! Y reviews due."
 *   3. streak >= 1 AND reviews == 0 → "No reviews today · Start a new lesson…"
 *   4. streak == 0 AND reviews == 0 → no notification scheduled
 */

import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Storage, K_NOTIF_ASKED, todayKey } from './store/storage';
import { getCardIndex } from './data/dataset';

// ─── Android notification channel ────────────────────────────────────────────
const CHANNEL_ID = 'abra-daily';

export async function configureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Daily Review Reminder',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#C4623D',
    sound: 'default',
  });
}

// ─── Permissions ─────────────────────────────────────────────────────────────

/**
 * Shows the OS permission dialog exactly once (first launch). Subsequent calls
 * return the current system status without prompting again.
 */
export async function requestPermissionsIfNeeded(): Promise<boolean> {
  const asked = await AsyncStorage.getItem(K_NOTIF_ASKED);
  if (asked !== null) {
    // Already asked — reflect whatever the user set in iOS/Android Settings.
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  }
  // First launch after this feature ships.
  const { status } = await Notifications.requestPermissionsAsync();
  await AsyncStorage.setItem(K_NOTIF_ASKED, 'true');
  return status === 'granted';
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Counts SM-2 cards that are currently due (dueAt ≤ now), matching the same
 * logic AppContext uses for the Review tab counter.
 */
function computeReviewsDue(records: Record<string, any>): number {
  const now = Date.now();
  let count = 0;
  const cardIndex = getCardIndex();
  cardIndex.forEach((_, id) => {
    const rec = records[id];
    if (!rec || rec.suspended || !rec.firstSeenAt) return;
    if (
      (rec.status === 'review' ||
        rec.status === 'mature' ||
        rec.status === 'learning') &&
      rec.dueAt <= now
    ) {
      count++;
    }
  });
  return count;
}

/**
 * Returns the effective streak count for notification copy.
 *
 * A streak is "alive" if the user studied today OR yesterday (they still have
 * a chance to study today without breaking it). If lastDay is older, the
 * streak is considered broken and we return 0.
 */
function effectiveStreak(streak: {
  count: number;
  lastDay: string;
}): number {
  if (streak.count === 0) return 0;
  const today = todayKey();
  const yesterday = todayKey(new Date(Date.now() - 86_400_000));
  if (streak.lastDay === today || streak.lastDay === yesterday) {
    return streak.count;
  }
  return 0; // missed a day — streak broken
}

/** Next occurrence of 7:00:00 AM local time. */
function nextSevenAM(): Date {
  const now = new Date();
  const candidate = new Date();
  candidate.setHours(7, 0, 0, 0);
  if (candidate <= now) {
    candidate.setDate(candidate.getDate() + 1);
  }
  return candidate;
}

// ─── Main scheduling function ─────────────────────────────────────────────────

/**
 * Cancel any pending Abra notification and schedule a fresh one for the next
 * 7:00 AM, using live review count + streak pulled from AsyncStorage.
 *
 * Call this:
 *   • On first app launch (after permission is granted)
 *   • Every time the app is backgrounded or closed
 */
export async function scheduleOrCancelDailyNotification(): Promise<void> {
  // Always wipe stale notifications first.
  await Notifications.cancelAllScheduledNotificationsAsync();

  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;

  // Pull current state from AsyncStorage — no React state needed.
  const [records, streak] = await Promise.all([
    Storage.getAllSM2(),
    Storage.getStreak(),
  ]);

  const reviewsDue = computeReviewsDue(records);
  const streakVal = effectiveStreak(streak);

  // ── Pick notification body (or bail) ───────────────────────────────────────
  let body: string | null = null;
  const rLabel = reviewsDue === 1 ? 'review' : 'reviews';

  if (streakVal === 0 && reviewsDue > 0) {
    // Case 1 — no active streak, but cards are due
    body = `Start your streak today! ${reviewsDue} ${rLabel} due today.`;
  } else if (streakVal >= 1 && reviewsDue > 0) {
    // Case 2 — active streak + cards due
    body = `Don't break your ${streakVal} day streak! ${reviewsDue} ${rLabel} due today.`;
  } else if (streakVal >= 1 && reviewsDue === 0) {
    // Case 3 — active streak but nothing due
    body = `No reviews today · Start a new lesson to keep your streak alive`;
  }
  // Case 4 — streak 0, reviews 0 → nothing to say, leave cancelled.

  if (!body) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Abra',
      body,
      sound: true,
      // Data payload used by the tap handler to route to the Review tab.
      data: { screen: 'review' },
    },
    trigger: {
      type: SchedulableTriggerInputTypes.DATE,
      date: nextSevenAM(),
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
    },
  });
}
