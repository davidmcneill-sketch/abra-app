import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Flame } from 'lucide-react-native';
import { useApp } from '../../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../../src/theme';

export default function ReviewTab() {
  const router = useRouter();
  const { reviewsDue, reviewsDueTomorrow, streakCount, reloadFromStorage } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await reloadFromStorage();
    } finally {
      setRefreshing(false);
    }
  }, [reloadFromStorage]);

  const startReview = () => {
    if (reviewsDue === 0) return;
    router.push({ pathname: '/study', params: { mode: 'review' } });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="review-tab">
      <View style={styles.header}>
        <Text style={styles.brand}>Abra</Text>
        <View style={[styles.streakBadge, streakCount > 0 ? styles.streakBadgeActive : styles.streakBadgeZero]}>
          <Flame size={16} color={streakCount > 0 ? colors.terracotta : '#AAAAAA'} />
          <Text style={[styles.streakCount, { color: streakCount > 0 ? colors.terracotta : '#AAAAAA' }]}>
            {streakCount}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.terracotta}
            colors={[colors.terracotta]}
            testID="review-refresh"
          />
        }
      >
        <View style={styles.body}>
        {reviewsDue > 0 ? (
          <>
            <Pressable
              onPress={startReview}
              style={styles.dueBlock}
              testID="due-block"
            >
              <View style={styles.row}>
                <Text style={styles.dueCount} testID="due-count">{reviewsDue}</Text>
                <Text style={styles.dueLabel}>
                  {reviewsDue === 1 ? 'review due' : 'reviews due'}
                </Text>
              </View>
              {reviewsDueTomorrow > 0 && (
                <Text style={styles.dueTomorrow}>
                  {reviewsDueTomorrow} due tomorrow
                </Text>
              )}
              <View style={styles.startCta}>
                <Text style={styles.startCtaLabel}>Start session</Text>
                <Ionicons name="arrow-forward" size={16} color={colors.terracotta} />
              </View>
            </Pressable>
          </>
        ) : (
          <View style={styles.caughtUp} testID="caught-up">
            <Text style={styles.caughtUpTitle}>You're all caught up</Text>
            <Text style={styles.caughtUpSub}>
              {reviewsDueTomorrow > 0
                ? `${reviewsDueTomorrow} ${reviewsDueTomorrow === 1 ? 'card' : 'cards'} due tomorrow`
                : 'No reviews scheduled yet'}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/learn')}
              style={styles.learnPrompt}
              testID="go-learn"
            >
              <Text style={styles.learnPromptLabel}>Go to Learn</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.terracotta} />
            </Pressable>
          </View>
        )}

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: 16,
  },
  streakBadgeActive: {
    backgroundColor: '#FBE8DD',
  },
  streakBadgeZero: {
    backgroundColor: '#E8E8E8',
  },
  streakCount: {
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  brand: {
    fontFamily: fonts.bold,
    fontSize: 22,
    color: colors.terracotta,
    letterSpacing: 1.5,
  },
  body: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    minHeight: 480,
  },
  scroll: {
    flexGrow: 1,
  },
  dueBlock: {
    paddingVertical: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
  },
  dueCount: {
    fontFamily: fonts.bold,
    fontSize: 84,
    color: colors.ink,
    lineHeight: 88,
  },
  dueLabel: {
    fontFamily: fonts.regular,
    fontSize: 22,
    color: colors.inkSoft,
    marginLeft: spacing.md,
    marginBottom: spacing.md,
  },
  dueTomorrow: {
    fontFamily: fonts.italic,
    fontSize: 14,
    color: colors.inkMuted,
    marginTop: spacing.sm,
  },
  startCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.lg,
  },
  startCtaLabel: {
    fontFamily: fonts.semibold,
    color: colors.terracotta,
    fontSize: 16,
    letterSpacing: 0.3,
  },
  caughtUp: { paddingVertical: spacing.xl },
  caughtUpTitle: {
    fontFamily: fonts.bold,
    fontSize: 36,
    color: colors.ink,
    lineHeight: 42,
  },
  caughtUpSub: {
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.inkMuted,
    marginTop: spacing.md,
  },
  learnPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.lg,
  },
  learnPromptLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.terracotta,
  },
});
