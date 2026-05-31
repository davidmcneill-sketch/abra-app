import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useApp } from '../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../src/theme';
import { newRecord, statusLabel, timeUntilDueLabel } from '../src/store/sm2';
import { CardIndexEntry, CardType, CustomCard } from '../src/data/types';

function customCardToEntry(c: CustomCard): CardIndexEntry {
  return {
    card: {
      id: c.id,
      type: 'provider' as CardType,
      english: c.english,
      spanish: c.spanish,
      pronunciation: c.pronunciation,
      tip: c.tip,
      what_you_hear: null,
    },
    occurrences: [{ lessonId: 'custom', lessonTitle: 'My Cards', parentLabel: 'My Cards' }],
  };
}

export default function MyCardsScreen() {
  const router = useRouter();
  const { customCards, records, toggleSuspend } = useApp();
  const [detail, setDetail] = useState<CardIndexEntry | null>(null);

  const entries = useMemo(() => customCards.map(customCardToEntry), [customCards]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/browse');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="my-cards-screen">
      <View style={styles.header}>
        <Pressable onPress={goBack} hitSlop={12} testID="my-cards-back">
          <Text style={styles.backLink}>← Back</Text>
        </Pressable>
        <Text style={styles.title}>My Cards</Text>
        <Text style={styles.subtitle}>{entries.length} custom {entries.length === 1 ? 'card' : 'cards'}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {entries.length === 0 && (
          <Text style={styles.empty}>No custom cards yet.</Text>
        )}
        {entries.map((e) => {
          const rec = records[e.card.id] ?? newRecord(e.card.id, Date.now());
          return (
            <View key={e.card.id} style={styles.row} testID={`my-card-${e.card.id}`}>
              <Pressable style={{ flex: 1 }} onPress={() => setDetail(e)}>
                <View style={styles.rowTop}>
                  <Text style={styles.rowEn} numberOfLines={1}>{e.card.english}</Text>
                  <View style={styles.customBadge}>
                    <Text style={styles.customBadgeLabel}>Custom</Text>
                  </View>
                </View>
                <Text style={styles.rowEs} numberOfLines={1}>{e.card.spanish}</Text>
                <View style={styles.rowMeta}>
                  <Text style={styles.statusPill}>{statusLabel(rec)}</Text>
                  <Text style={styles.metaDot}>·</Text>
                  <Text style={styles.timeText}>{timeUntilDueLabel(rec, Date.now())}</Text>
                </View>
              </Pressable>
              <View style={styles.suspendCol}>
                <Text style={styles.suspendLabel}>{rec.suspended ? 'Suspended' : 'Active'}</Text>
                <Switch
                  value={!rec.suspended}
                  onValueChange={() => toggleSuspend(e.card.id)}
                  trackColor={{ false: colors.divider, true: colors.terracottaSoft }}
                  thumbColor={rec.suspended ? colors.inkFaint : colors.terracotta}
                  testID={`suspend-my-${e.card.id}`}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>

      <CustomCardDetailModal entry={detail} onClose={() => setDetail(null)} />
    </SafeAreaView>
  );
}

function CustomCardDetailModal({
  entry,
  onClose,
}: {
  entry: CardIndexEntry | null;
  onClose: () => void;
}) {
  const { records, toggleSuspend } = useApp();
  if (!entry) return null;
  const rec = records[entry.card.id] ?? newRecord(entry.card.id, Date.now());
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBack} onPress={onClose}>
        <Pressable style={styles.detailCard} onPress={() => {}}>
          <View style={styles.detailTypeRow}>
            <Text style={styles.detailType}>You say</Text>
            <View style={styles.customBadge}>
              <Text style={styles.customBadgeLabel}>Custom</Text>
            </View>
          </View>
          <Text style={styles.detailSpanish}>{entry.card.spanish}</Text>
          <Text style={styles.detailEnglish}>{entry.card.english}</Text>
          {!!entry.card.pronunciation && (
            <Text style={styles.detailPron}>{entry.card.pronunciation}</Text>
          )}
          {!!entry.card.tip && (
            <Text style={styles.detailTip}>{entry.card.tip}</Text>
          )}
          <View style={styles.detailMeta}>
            <Text style={styles.detailMetaLabel}>Status</Text>
            <Text style={styles.detailMetaValue}>{statusLabel(rec)}</Text>
          </View>
          <View style={styles.detailMeta}>
            <Text style={styles.detailMetaLabel}>Next review</Text>
            <Text style={styles.detailMetaValue}>{timeUntilDueLabel(rec, Date.now())}</Text>
          </View>
          <Pressable onPress={() => toggleSuspend(entry.card.id)} style={styles.suspendBtn}>
            <Text style={styles.suspendBtnLabel}>{rec.suspended ? 'Unsuspend' : 'Suspend'}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  backLink: {
    fontFamily: fonts.medium,
    color: colors.terracotta,
    fontSize: 14,
    marginBottom: spacing.sm,
  },
  title: { fontFamily: fonts.bold, fontSize: 30, color: colors.ink },
  subtitle: {
    fontFamily: fonts.italic,
    fontSize: 13,
    color: colors.inkMuted,
    marginTop: spacing.xs,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  empty: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowEn: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ink,
    flexShrink: 1,
  },
  rowEs: {
    fontFamily: fonts.italic,
    fontSize: 13,
    color: colors.terracotta,
    marginTop: 2,
  },
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  statusPill: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.inkMuted,
    letterSpacing: 0.3,
  },
  metaDot: { color: colors.inkFaint },
  timeText: {
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.inkMuted,
  },
  customBadge: {
    backgroundColor: colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  customBadgeLabel: {
    fontFamily: fonts.italic,
    fontSize: 10,
    color: colors.inkMuted,
    letterSpacing: 0.3,
  },
  suspendCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  suspendLabel: {
    fontFamily: fonts.italic,
    fontSize: 10,
    color: colors.inkFaint,
    letterSpacing: 0.3,
  },
  modalBack: {
    flex: 1,
    backgroundColor: 'rgba(20,12,4,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  detailCard: {
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    width: '100%',
    maxWidth: 480,
    padding: spacing.lg,
  },
  detailTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  detailType: {
    fontFamily: fonts.italic,
    fontSize: 12,
    color: colors.terracotta,
    letterSpacing: 0.5,
  },
  detailSpanish: {
    fontFamily: fonts.semibold,
    fontSize: 24,
    color: colors.ink,
    lineHeight: 32,
  },
  detailEnglish: {
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.inkSoft,
    marginTop: spacing.xs,
  },
  detailPron: {
    fontFamily: fonts.medium,
    color: colors.terracotta,
    fontSize: 14,
    marginTop: spacing.sm,
  },
  detailTip: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 13,
    marginTop: spacing.sm,
    lineHeight: 19,
  },
  detailMeta: {
    marginTop: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    gap: spacing.md,
  },
  detailMetaLabel: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 12,
  },
  detailMetaValue: {
    fontFamily: fonts.medium,
    color: colors.ink,
    fontSize: 13,
    flexShrink: 1,
    textAlign: 'right',
  },
  suspendBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.bg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  suspendBtnLabel: {
    fontFamily: fonts.semibold,
    color: colors.terracotta,
    fontSize: 14,
  },
});
