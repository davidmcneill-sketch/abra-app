import React, { useMemo, useState } from 'react';
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Check } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useApp } from '../../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../../src/theme';
import { getDataset } from '../../src/data/dataset';
import { newRecord } from '../../src/store/sm2';
import { Storage } from '../../src/store/storage';

interface LessonStat {
  unseen: number;
  learning: number;
  review: number;
  mature: number;
  suspended: number;
  total: number;
}

interface SectionEntry {
  id: string;
  label: string;
  cardIds: string[];
  comingSoon: boolean;
}

export default function ProgressTab() {
  const router = useRouter();
  const { totals, records, resetAll, streakCount, longestStreak, reloadFromStorage } = useApp();
  const ds = getDataset();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const totalCards = totals.unseen + totals.learning + totals.review + totals.mature;
  const progressPct = totalCards > 0
    ? Math.round(((totals.learning + totals.review + totals.mature) / totalCards) * 100)
    : 0;

  const allSections = useMemo(() => {
    const out: SectionEntry[] = [];

    // High Yield Introduction — roll up all 16 intro lessons
    const introCardIds = ds.intro.lessons.flatMap((l) => l.cards.map((c) => c.id));
    out.push({
      id: 'high_yield_intro',
      label: 'Introduction',
      cardIds: introCardIds,
      comingSoon: false,
    });

    // Library sections
    ds.library.categories.forEach((cat) =>
      cat.sections.forEach((sec) => {
        const cardIds = sec.coming_soon
          ? []
          : sec.lessons.flatMap((l) => l.cards.map((c) => c.id));
        out.push({
          id: sec.id,
          label: sec.title,
          cardIds,
          comingSoon: sec.coming_soon ?? false,
        });
      })
    );

    return out;
  }, [ds]);

  const sectionStats = useMemo(() => {
    return allSections.map((sec) => {
      const s: LessonStat = {
        unseen: 0,
        learning: 0,
        review: 0,
        mature: 0,
        suspended: 0,
        total: sec.cardIds.length,
      };
      sec.cardIds.forEach((id) => {
        const rec = records[id] ?? newRecord(id, Date.now());
        if (rec.suspended) s.suspended += 1;
        else if (!rec || rec.firstSeenAt === 0) s.unseen += 1;
        else if (rec.status === 'learning') s.learning += 1;
        else if (rec.status === 'mature') s.mature += 1;
        else s.review += 1;
      });
      return { ...sec, s };
    });
  }, [allSections, records]);

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="progress-tab">
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleRow}>
          <Text style={styles.title}>Progress</Text>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            style={styles.gearBtn}
            hitSlop={12}
            testID="settings-gear"
          >
            <Ionicons name="settings-outline" size={22} color={colors.inkMuted} />
          </Pressable>
        </View>

        {/* Total progress bar */}
        <View style={styles.progressBarBlock}>
          <View style={styles.progressBarLabelRow}>
            <Text style={styles.progressBarLabel}>Total progress</Text>
            <Text style={styles.progressBarPct}>{progressPct}%</Text>
          </View>
          <View style={styles.progressBarTrack}>
            <View style={[styles.progressBarFill, { width: `${progressPct}%` }]} />
          </View>
        </View>

        {/* Streak boxes */}
        <View style={styles.streakRow}>
          <View style={styles.streakBox}>
            <Text style={styles.streakNumber}>{streakCount}</Text>
            <Text style={styles.streakLabel}>Current streak</Text>
            <Text style={styles.streakSub}>days</Text>
          </View>
          <View style={styles.streakBox}>
            <Text style={styles.streakNumber}>{longestStreak}</Text>
            <Text style={styles.streakLabel}>Longest streak</Text>
            <Text style={styles.streakSub}>days</Text>
          </View>
        </View>

        <Text style={styles.sectionHeading}>By section</Text>

        {sectionStats.map((row) => {
          const nonSuspended = row.s.total - row.s.suspended;
          const isComplete = !row.comingSoon && nonSuspended > 0 && row.s.unseen === 0;
          return (
            <View key={row.id} style={styles.sectionRow} testID={`prog-${row.id}`}>
              <View style={styles.titleLine}>
                <Text style={styles.sectionLabel}>{row.label}</Text>
                {row.comingSoon && (
                  <Text style={styles.comingSoonBadge}>Coming soon</Text>
                )}
              </View>
              {!row.comingSoon && (
                <View style={styles.barLine}>
                  <SegmentBar s={row.s} />
                  {isComplete ? (
                    <View style={styles.completionCircle}>
                      <Check size={16} color={colors.goodInk} strokeWidth={2.5} />
                    </View>
                  ) : (
                    <Text style={styles.countLabel}>
                      {nonSuspended - row.s.unseen} / {nonSuspended}
                    </Text>
                  )}
                </View>
              )}
            </View>
          );
        })}

        <Pressable
          onPress={() => Linking.openURL('https://www.notion.so/Privacy-Policy-36131b1faf0480759697e23f4434389c?source=copy_link')}
          style={styles.privacyLink}
        >
          <Text style={styles.privacyText}>Privacy Policy</Text>
        </Pressable>
      </ScrollView>
      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <Pressable style={styles.modalBack} onPress={() => setSettingsOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Settings</Text>
              <Pressable onPress={() => setSettingsOpen(false)} hitSlop={12}>
                <Ionicons name="close" size={22} color={colors.inkMuted} />
              </Pressable>
            </View>

            <Pressable
              style={styles.settingsRow}
              onPress={() => {
                setSettingsOpen(false);
                Linking.openURL(
                  'mailto:davidmcneill145@gmail.com?subject=Abra%20Feedback'
                );
              }}
            >
              <Ionicons name="mail-outline" size={20} color={colors.terracotta} style={styles.settingsRowIcon} />
              <Text style={styles.settingsRowLabel}>Give Feedback</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.inkFaint} />
            </Pressable>

            <Pressable
              style={styles.resetInModal}
              testID="reset-progress"
              onPress={() =>
                Alert.alert(
                  'Reset all progress?',
                  "This will erase all your card progress and streak data. This can't be undone.",
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Reset', style: 'destructive', onPress: resetAll },
                  ]
                )
              }
            >
              <Text style={styles.resetInModalLabel}>Reset all progress</Text>
            </Pressable>

            <Pressable
              style={styles.resetInModal}
              onPress={async () => {
                await Storage.setOnboardingComplete(false);
                await reloadFromStorage();
                setSettingsOpen(false);
                router.replace('/');
              }}
            >
              <Text style={styles.devResetLabel}>Reset Onboarding (dev)</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function SegmentBar({ s }: { s: LessonStat }) {
  const total = Math.max(1, s.total);
  const seg = (n: number) => `${(n / total) * 100}%` as `${number}%`;
  return (
    <View style={styles.segBar}>
      <View style={[styles.seg, { width: seg(s.mature), backgroundColor: colors.goodInk }]} />
      <View style={[styles.seg, { width: seg(s.review), backgroundColor: colors.terracotta }]} />
      <View style={[styles.seg, { width: seg(s.learning), backgroundColor: colors.hardInk }]} />
      <View style={[styles.seg, { width: seg(s.suspended), backgroundColor: colors.inkMuted }]} />
      <View style={[styles.seg, { width: seg(s.unseen), backgroundColor: colors.divider }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 30,
    color: colors.ink,
  },
  gearBtn: {
    padding: spacing.xs,
  },
  modalBack: {
    flex: 1,
    backgroundColor: 'rgba(20,12,4,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    width: '100%',
    maxWidth: 480,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  modalTitle: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.ink,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    gap: spacing.sm,
  },
  settingsRowIcon: {
    width: 24,
    textAlign: 'center',
  },
  settingsRowLabel: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
  },
  progressBarBlock: {
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  progressBarLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  progressBarLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.inkSoft,
  },
  progressBarPct: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.terracotta,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.divider,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.terracotta,
  },
  streakRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  streakBox: {
    flex: 1,
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  streakNumber: {
    fontFamily: fonts.bold,
    fontSize: 28,
    color: colors.ink,
    lineHeight: 34,
  },
  streakLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  streakSub: {
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.inkMuted,
  },
  sectionHeading: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 12,
    letterSpacing: 0.5,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionRow: {
    paddingVertical: 10,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionLabel: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
  },
  comingSoonBadge: {
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.terracotta,
    backgroundColor: '#FBE8DD',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  barLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  completionCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.goodBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: colors.divider,
  },
  seg: { height: '100%' },
  countLabel: {
    width: 52,
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.inkMuted,
    textAlign: 'right',
  },
  resetInModal: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  resetInModalLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.againInk,
  },
  devResetLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.inkMuted,
  },
  privacyLink: {
    alignSelf: 'center',
    paddingVertical: spacing.sm,
  },
  privacyText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.inkFaint,
    textDecorationLine: 'underline',
  },
});
