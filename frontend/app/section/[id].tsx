import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../../src/theme';
import { getDataset } from '../../src/data/dataset';
import { Lesson, Section } from '../../src/data/types';

export default function SectionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const sectionId = params.id;
  const { lessonComplete, lessonsWithNewCards } = useApp();
  const ds = getDataset();

  const section: Section | null = useMemo(() => {
    for (const cat of ds.library.categories) {
      for (const sec of cat.sections) {
        if (sec.id === sectionId) return sec;
      }
    }
    return null;
  }, [ds, sectionId]);

  // Sequential unlock within this section: lesson N+1 requires lesson N.
  const unlockUpTo = useMemo(() => {
    if (!section) return 0;
    let n = 0;
    for (let i = 0; i < section.lessons.length; i++) {
      if (lessonComplete[section.lessons[i].id]) n = i + 1;
      else break;
    }
    return n;
  }, [section, lessonComplete]);

  const startLesson = (lesson: Lesson) => {
    router.push({ pathname: '/study', params: { mode: 'learn', lessonId: lesson.id } });
  };

  const startLessonOnlyNew = (lesson: Lesson) => {
    router.push({
      pathname: '/study',
      params: { mode: 'learn', lessonId: lesson.id, onlyNew: 'true' },
    });
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/learn');
  };

  if (!section) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Pressable onPress={goBack} hitSlop={12} testID="section-back">
            <Text style={styles.backLink}>← Back</Text>
          </Pressable>
          <Text style={styles.title}>Section not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID={`section-screen-${section.id}`}>
      <View style={styles.header}>
        <Pressable onPress={goBack} hitSlop={12} testID="section-back">
          <Text style={styles.backLink}>← Back</Text>
        </Pressable>
        <Text style={styles.title}>{section.title}</Text>
        <Text style={styles.subtitle}>{section.description}</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {section.lessons.map((lesson, idx) => {
          const completed = !!lessonComplete[lesson.id];
          const current = !completed && idx === unlockUpTo;
          const locked = !completed && idx > unlockUpTo;
          const hasNew = completed && lessonsWithNewCards.has(lesson.id);
          // Body is tappable only when the lesson has new cards added since
          // last completion. Otherwise completed lessons stay non-tappable
          // and current/locked lessons keep their existing in-card CTAs.
          const Container: any = hasNew ? Pressable : View;
          const containerProps = hasNew
            ? { onPress: () => startLessonOnlyNew(lesson), testID: `sec-lesson-${lesson.id}` }
            : { testID: `sec-lesson-${lesson.id}` };
          return (
            <Container
              key={lesson.id}
              style={[
                styles.lessonCard,
                locked && styles.lessonFuture,
              ]}
              {...containerProps}
            >
              <View style={styles.lessonHeader}>
                <Text style={styles.lessonNumber}>Lesson {idx + 1}</Text>
                <View style={styles.headerRightRow}>
                  {hasNew && (
                    <View style={styles.newBadge} testID={`new-badge-${lesson.id}`}>
                      <Text style={styles.newBadgeLabel}>New</Text>
                    </View>
                  )}
                  {completed && (
                    <Ionicons name="checkmark-circle" size={20} color={colors.terracotta} />
                  )}
                </View>
              </View>
              <Text style={styles.lessonTitle}>{lesson.title}</Text>
              <View style={styles.lessonMetaRow}>
                <Text style={styles.lessonMetaTag}>
                  {lesson.type === 'provider' ? 'Provider' : 'Patient'}
                </Text>
                <Text style={styles.lessonMetaDot}>·</Text>
                <Text style={styles.lessonMeta}>{lesson.cards.length} cards</Text>
              </View>
              {!!lesson.description && (
                <Text style={styles.lessonDesc}>{lesson.description}</Text>
              )}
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
            </Container>
          );
        })}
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
  backLink: {
    fontFamily: fonts.medium,
    color: colors.terracotta,
    fontSize: 14,
    marginBottom: spacing.sm,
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
  headerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newBadge: {
    backgroundColor: colors.terracotta,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  newBadgeLabel: {
    fontFamily: fonts.semibold,
    color: '#fff',
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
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
});
