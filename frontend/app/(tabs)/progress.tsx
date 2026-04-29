import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../../src/theme';
import { getDataset } from '../../src/data/dataset';
import { newRecord } from '../../src/store/sm2';

interface LessonStat {
  unseen: number;
  learning: number;
  review: number;
  mature: number;
  suspended: number;
  total: number;
}

export default function ProgressTab() {
  const { totals, records, resetAll } = useApp();
  const ds = getDataset();
  const allLessons = useMemo(() => {
    const out: { id: string; label: string; cardIds: string[] }[] = [];
    ds.intro.lessons.forEach((l) =>
      out.push({ id: l.id, label: `Lesson ${l.number} · ${l.title}`, cardIds: l.cards.map((c) => c.id) })
    );
    ds.library.categories.forEach((cat) =>
      cat.sections.forEach((sec) =>
        sec.lessons.forEach((l) =>
          out.push({
            id: l.id,
            label: `${sec.title} · ${l.title}`,
            cardIds: l.cards.map((c) => c.id),
          })
        )
      )
    );
    return out;
  }, [ds]);

  const stats: { id: string; label: string; s: LessonStat }[] = useMemo(() => {
    return allLessons.map((l) => {
      const s: LessonStat = {
        unseen: 0,
        learning: 0,
        review: 0,
        mature: 0,
        suspended: 0,
        total: l.cardIds.length,
      };
      l.cardIds.forEach((id) => {
        const rec = records[id] ?? newRecord(id, Date.now());
        if (rec.suspended) s.suspended += 1;
        else if (!rec || rec.firstSeenAt === 0) s.unseen += 1;
        else if (rec.status === 'learning') s.learning += 1;
        else if (rec.status === 'mature') s.mature += 1;
        else s.review += 1;
      });
      return { id: l.id, label: l.label, s };
    });
  }, [allLessons, records]);

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="progress-tab">
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Progress</Text>

        <View style={styles.totalsBlock}>
          <SummaryRow label="Unseen" value={totals.unseen} color={colors.inkFaint} />
          <SummaryRow label="Learning" value={totals.learning} color={colors.hardInk} />
          <SummaryRow label="Review" value={totals.review} color={colors.terracotta} />
          <SummaryRow label="Mature" value={totals.mature} color={colors.goodInk} />
          <SummaryRow label="Suspended" value={totals.suspended} color={colors.inkMuted} />
        </View>

        <Text style={styles.section}>Per lesson</Text>
        {stats.map((row) => (
          <View key={row.id} style={styles.lessonRow} testID={`prog-${row.id}`}>
            <Text style={styles.lessonLabel} numberOfLines={1}>
              {row.label}
            </Text>
            <SegmentBar s={row.s} />
            <Text style={styles.lessonCount}>
              {row.s.total - row.s.unseen} / {row.s.total}
            </Text>
          </View>
        ))}

        <Pressable onPress={resetAll} style={styles.resetBtn} testID="reset-progress">
          <Text style={styles.resetLabel}>Reset all progress</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.sumRow}>
      <View style={[styles.sumDot, { backgroundColor: color }]} />
      <Text style={styles.sumLabel}>{label}</Text>
      <View style={{ flex: 1 }} />
      <Text style={styles.sumValue}>{value}</Text>
    </View>
  );
}

function SegmentBar({ s }: { s: LessonStat }) {
  const total = Math.max(1, s.total);
  const seg = (n: number) => `${(n / total) * 100}%`;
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
  title: {
    fontFamily: fonts.bold,
    fontSize: 30,
    color: colors.ink,
    marginBottom: spacing.lg,
  },
  totalsBlock: {
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
    gap: 4,
  },
  sumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: spacing.sm,
  },
  sumDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sumLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.inkSoft,
  },
  sumValue: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.ink,
  },
  section: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 12,
    letterSpacing: 0.5,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: spacing.sm,
  },
  lessonLabel: {
    flex: 1.4,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.ink,
  },
  segBar: {
    flex: 2,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: colors.divider,
  },
  seg: { height: '100%' },
  lessonCount: {
    width: 56,
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.inkMuted,
    textAlign: 'right',
  },
  resetBtn: {
    marginTop: spacing.xl,
    alignSelf: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  resetLabel: {
    fontFamily: fonts.italic,
    color: colors.inkFaint,
    fontSize: 12,
  },
});
