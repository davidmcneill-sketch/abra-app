import AsyncStorage from '@react-native-async-storage/async-storage';
import { SM2Record } from './sm2';
import { CustomCard } from '../data/types';

const K_DATA_VERSION = 'abra:dataVersion';
const K_SM2 = 'abra:sm2';
const K_LESSON_DONE = 'abra:lessonComplete';
const K_INTRO_DONE = 'abra:introComplete';
const K_ONBOARDING = 'abra:onboardingComplete';
const K_TUTORIAL = 'abra:tutorialComplete';
const K_PROFILE = 'abra:profileType'; // 'dentist' | 'student'
const K_STREAK = 'abra:streak';
const K_LONGEST_STREAK = 'abra:longestStreak';
const K_CUSTOM_CARDS = 'abra:customCards';
const K_USER_ID = 'abra:userId';
const K_AUTOPLAY = 'abra:autoplay';
// Tracks whether we've already shown the OS notification permission dialog.
// Not cleared on resetAll — we only ever ask once per device install.
export const K_NOTIF_ASKED = 'abra:notifPermissionAsked';

export interface StreakInfo {
  count: number;
  lastDay: string; // YYYY-MM-DD local
  cardsToday: number;
}

export const Storage = {
  async getDataVersion(): Promise<number | null> {
    const v = await AsyncStorage.getItem(K_DATA_VERSION);
    return v ? parseInt(v, 10) : null;
  },
  async setDataVersion(v: number) {
    await AsyncStorage.setItem(K_DATA_VERSION, String(v));
  },

  async getAllSM2(): Promise<Record<string, SM2Record>> {
    const raw = await AsyncStorage.getItem(K_SM2);
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  },
  async setAllSM2(rec: Record<string, SM2Record>) {
    await AsyncStorage.setItem(K_SM2, JSON.stringify(rec));
  },

  async getLessonComplete(): Promise<Record<string, boolean>> {
    const raw = await AsyncStorage.getItem(K_LESSON_DONE);
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  },
  async setLessonComplete(map: Record<string, boolean>) {
    await AsyncStorage.setItem(K_LESSON_DONE, JSON.stringify(map));
  },

  async getIntroComplete(): Promise<boolean> {
    return (await AsyncStorage.getItem(K_INTRO_DONE)) === 'true';
  },
  async setIntroComplete(v: boolean) {
    await AsyncStorage.setItem(K_INTRO_DONE, v ? 'true' : 'false');
  },

  async getOnboardingComplete(): Promise<boolean> {
    return (await AsyncStorage.getItem(K_ONBOARDING)) === 'true';
  },
  async setOnboardingComplete(v: boolean) {
    await AsyncStorage.setItem(K_ONBOARDING, v ? 'true' : 'false');
  },

  async getTutorialComplete(): Promise<boolean> {
    return (await AsyncStorage.getItem(K_TUTORIAL)) === 'true';
  },
  async setTutorialComplete(v: boolean) {
    await AsyncStorage.setItem(K_TUTORIAL, v ? 'true' : 'false');
  },

  async getProfile(): Promise<string | null> {
    return AsyncStorage.getItem(K_PROFILE);
  },
  async setProfile(v: string) {
    await AsyncStorage.setItem(K_PROFILE, v);
  },

  async getStreak(): Promise<StreakInfo> {
    const raw = await AsyncStorage.getItem(K_STREAK);
    if (!raw) return { count: 0, lastDay: '', cardsToday: 0 };
    try {
      return JSON.parse(raw);
    } catch {
      return { count: 0, lastDay: '', cardsToday: 0 };
    }
  },
  async setStreak(s: StreakInfo) {
    await AsyncStorage.setItem(K_STREAK, JSON.stringify(s));
  },

  async getLongestStreak(): Promise<number> {
    const v = await AsyncStorage.getItem(K_LONGEST_STREAK);
    return v ? parseInt(v, 10) : 0;
  },
  async setLongestStreak(n: number) {
    await AsyncStorage.setItem(K_LONGEST_STREAK, String(n));
  },

  async getCustomCards(): Promise<CustomCard[]> {
    const raw = await AsyncStorage.getItem(K_CUSTOM_CARDS);
    if (!raw) return [];
    try { return JSON.parse(raw); } catch { return []; }
  },
  async setCustomCards(cards: CustomCard[]) {
    await AsyncStorage.setItem(K_CUSTOM_CARDS, JSON.stringify(cards));
  },

  async getUserId(): Promise<string> {
    const existing = await AsyncStorage.getItem(K_USER_ID);
    if (existing) return existing;
    const id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
    await AsyncStorage.setItem(K_USER_ID, id);
    return id;
  },

  async getAutoplay(): Promise<boolean> {
    return (await AsyncStorage.getItem(K_AUTOPLAY)) === 'true';
  },
  async setAutoplay(v: boolean) {
    await AsyncStorage.setItem(K_AUTOPLAY, v ? 'true' : 'false');
  },

  async resetAll() {
    await AsyncStorage.multiRemove([
      K_DATA_VERSION,
      K_SM2,
      K_LESSON_DONE,
      K_INTRO_DONE,
      K_ONBOARDING,
      K_TUTORIAL,
      K_PROFILE,
      K_STREAK,
      K_LONGEST_STREAK,
      K_CUSTOM_CARDS,
    ]);
  },
};

// Idempotent migration. v15 is the only version so far.
export async function runMigration(currentVersion: number) {
  const stored = await Storage.getDataVersion();
  if (stored === null) {
    // First install. Just mark version.
    await Storage.setDataVersion(currentVersion);
    return;
  }
  if (stored === currentVersion) return;
  // Read existing data, no transform needed yet, write back, set version.
  const existing = await Storage.getAllSM2();
  await Storage.setAllSM2(existing);
  await Storage.setDataVersion(currentVersion);
}

export function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
