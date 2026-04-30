import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../../src/theme';
import { getDataset } from '../../src/data/dataset';
import { Lesson } from '../../src/data/types';

export default function LearnTab() {
  const router = useRouter();
  const { introComplete, lessonComplete } = useApp();
  const ds = getDataset();
  const [view, setView] = useState<'intro' | 'library'>('intro');
  const [showLockMsg, setShowLockMsg] = useState(false);

  const introLessons = ds.intro.lessons;
  const firstIncompleteIdx = useMemo(
    () => introLessons.findIndex((l) => !lessonComplete[l.id]),
    [introLessons, lessonComplete]
  );

  const startLesson = (lesson: Lesson) => {
    router.push({ pathname: '/study', params: { mode: 'learn', lessonId: lesson.id } });
  };

  if (view === 'library' && introComplete) {
    return <LibraryView onBack={() => setView('intro')} startLesson={startLesson} />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="learn-tab">
      <View style={styles.header}>
        <Text style={styles.title}>Learn</Text>
        <Text style={styles.subtitle}>High Yield Introduction</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {introLessons.map((lesson, idx) => {
          const completed = !!lessonComplete[lesson.id];
          const current = idx === firstIncompleteIdx;
          const future = !completed && !current;
          return (
            <View
              key={lesson.id}
              style={[
                styles.lessonCard,
                future && styles.lessonFuture,
              ]}
              testID={`lesson-${lesson.id}`}
            >
              <View style={styles.lessonHeader}>
                <Text style={styles.lessonNumber}>Lesson {lesson.number}</Text>
                {completed && (
                  <Ionicons name="checkmark-circle" size={20} color={colors.terracotta} />
                )}
              </View>
              <Text style={styles.lessonTitle}>{lesson.title}</Text>
              <View style={styles.lessonMetaRow}>
                <Text style={styles.lessonMetaTag}>
                  {lesson.type === 'provider' ? 'Provider' : 'Patient'}
                </Text>
                <Text style={styles.lessonMetaDot}>·</Text>
                <Text style={styles.lessonMeta}>{lesson.cards.length} cards</Text>
              </View>
              <Text style={styles.lessonDesc}>{lesson.description}</Text>
              {current && (
                <Pressable
                  onPress={() => startLesson(lesson)}
                  style={styles.startBtn}
                  testID={`start-${lesson.id}`}
                >
                  <Text style={styles.startBtnLabel}>Start Lesson</Text>
                  <Ionicons name="arrow-forward" size={14} color="#fff" />
                </Pressable>
              )}
              {completed && (
                <View style={styles.completedBadge} testID={`completed-${lesson.id}`}>
                  <Ionicons name="checkmark" size={14} color={colors.goodInk} />
                  <Text style={styles.completedLabel}>Completed</Text>
                </View>
              )}
            </View>
          );
        })}

        {/* All Categories button */}
        <Pressable
          onPress={() => {
            if (introComplete) setView('library');
            else setShowLockMsg(true);
          }}
          style={[
            styles.libraryBtn,
            !introComplete && styles.libraryBtnLocked,
          ]}
          testID="all-categories"
        >
          <Ionicons
            name={introComplete ? 'library-outline' : 'lock-closed'}
            size={18}
            color={introComplete ? colors.terracotta : colors.inkFaint}
          />
          <Text style={[
            styles.libraryBtnLabel,
            !introComplete && styles.libraryBtnLabelLocked,
          ]}>All Categories</Text>
        </Pressable>
        {showLockMsg && !introComplete && (
          <Text style={styles.lockMsg} testID="lock-message">
            Complete all 16 lessons to unlock the full library.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function LibraryView({ onBack, startLesson }: { onBack: () => void; startLesson: (l: Lesson) => void }) {
  const { lessonComplete } = useApp();
  const ds = getDataset();
  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="library-view">
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12} testID="library-back">
          <Text style={styles.backLink}>← Back</Text>
        </Pressable>
        <Text style={styles.title}>All Categories</Text>
      </View>
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {ds.library.categories.map((cat) => (
          <View key={cat.id} style={styles.catBlock}>
            <View style={styles.catHeader}>
              <Text style={styles.catTitle}>{cat.title}</Text>
              {cat.coming_soon && (
                <Text style={styles.comingSoonBadge}>Coming Soon</Text>
              )}
            </View>
            <Text style={styles.catDesc}>{cat.description}</Text>
            {!cat.coming_soon &&
              cat.sections.map((sec) => {
                if (sec.coming_soon) {
                  return (
                    <View key={sec.id} style={styles.secCard}>
                      <View style={styles.lessonHeader}>
                        <Text style={styles.secTitle}>{sec.title}</Text>
                        <Text style={styles.comingSoonBadge}>Coming Soon</Text>
                      </View>
                      <Text style={styles.lessonDesc}>{sec.description}</Text>
                    </View>
                  );
                }
                // Sequential unlock
                let unlockUpTo = 0;
                for (let i = 0; i < sec.lessons.length; i++) {
                  if (lessonComplete[sec.lessons[i].id]) unlockUpTo = i + 1;
                  else break;
                }
                return (
                  <View key={sec.id} style={styles.secCard}>
                    <Text style={styles.secTitle}>{sec.title}</Text>
                    <Text style={styles.lessonDesc}>{sec.description}</Text>
                    {sec.lessons.map((lesson, i) => {
                      const completed = !!lessonComplete[lesson.id];
                      const locked = i > unlockUpTo;
                      const tappable = !locked && !completed;
                      return (
                        <Pressable
                          key={lesson.id}
                          onPress={() => tappable && startLesson(lesson)}
                          style={[
                            styles.libLessonRow,
                            locked && styles.lessonFuture,
                          ]}
                          disabled={!tappable}
                          testID={`lib-lesson-${lesson.id}`}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.libLessonTitle}>{lesson.title}</Text>
                            <Text style={styles.libLessonMeta}>
                              {lesson.cards.length} cards
                            </Text>
                          </View>
                          {completed ? (
                            <Ionicons name="checkmark-circle" size={18} color={colors.terracotta} />
                          ) : locked ? (
                            <Ionicons name="lock-closed" size={16} color={colors.inkFaint} />
                          ) : (
                            <Ionicons name="chevron-forward" size={16} color={colors.terracotta} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 30,
    color: colors.ink,
  },
  subtitle: {
    fontFamily: fonts.italic,
    fontSize: 13,
    color: colors.inkMuted,
    marginTop: spacing.xs,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  lessonCard: {
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  lessonFuture: { opacity: 0.45 },
  lessonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  lessonNumber: {
    fontFamily: fonts.medium,
    fontSize: 11,
    color: colors.terracotta,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  lessonTitle: {
    fontFamily: fonts.semibold,
    fontSize: 20,
    color: colors.ink,
  },
  lessonMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  lessonMetaTag: {
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.terracotta,
    letterSpacing: 0.5,
  },
  lessonMetaDot: { color: colors.inkFaint },
  lessonMeta: {
    fontFamily: fonts.italic,
    fontSize: 12,
    color: colors.inkMuted,
  },
  lessonDesc: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.inkSoft,
    lineHeight: 21,
  },
  startBtn: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.terracotta,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.xl,
    marginTop: spacing.md,
  },
  startBtnLabel: {
    fontFamily: fonts.semibold,
    color: '#fff',
    fontSize: 14,
    letterSpacing: 0.3,
  },
  reviewLink: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
  },
  reviewLinkLabel: {
    fontFamily: fonts.medium,
    color: colors.terracotta,
    fontSize: 13,
  },
  completedBadge: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: colors.goodBg,
    marginTop: spacing.md,
  },
  completedLabel: {
    fontFamily: fonts.semibold,
    color: colors.goodInk,
    fontSize: 13,
    letterSpacing: 0.3,
  },
  libraryBtn: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.terracottaSoft,
    justifyContent: 'center',
  },
  libraryBtnLocked: {
    borderColor: colors.divider,
    backgroundColor: '#F4EFE8',
  },
  libraryBtnLabel: {
    fontFamily: fonts.semibold,
    color: colors.terracotta,
    fontSize: 15,
  },
  libraryBtnLabelLocked: { color: colors.inkMuted },
  lockMsg: {
    textAlign: 'center',
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 13,
    marginTop: spacing.sm,
  },
  backLink: {
    fontFamily: fonts.medium,
    color: colors.terracotta,
    fontSize: 14,
    marginBottom: spacing.sm,
  },
  catBlock: { marginBottom: spacing.lg },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catTitle: {
    fontFamily: fonts.bold,
    fontSize: 22,
    color: colors.ink,
  },
  catDesc: {
    fontFamily: fonts.italic,
    fontSize: 13,
    color: colors.inkMuted,
    marginVertical: spacing.xs,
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
  secCard: {
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  secTitle: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  libLessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    marginTop: spacing.sm,
  },
  libLessonTitle: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ink,
  },
  libLessonMeta: {
    fontFamily: fonts.italic,
    fontSize: 12,
    color: colors.inkMuted,
    marginTop: 2,
  },
});
