import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../../src/theme';
import { getDataset } from '../../src/data/dataset';
import { Lesson } from '../../src/data/types';
import AddCardSheet from '../../src/components/AddCardSheet';

// Pure-RN circular progress ring using two clipped rotating half-discs.
// A white "hole" punched over the fill creates the stroke arc effect.
function SectionProgressRing({ completed, total }: { completed: number; total: number }) {
  const DIAM = 44;
  const R = 22;
  const STROKE = 3;
  const HOLE = DIAM - STROKE * 2;

  const pct = total === 0 ? 0 : Math.min(1, completed / total);

  // Negative rotation = CCW pivot, which sweeps the visible terracotta fill
  // clockwise from 12 o'clock as pct increases.
  const rightRotate = `${Math.max(-180, -pct * 360)}deg`;
  const leftRotate = `${pct > 0.5 ? Math.max(-180, -(pct - 0.5) * 360) : 0}deg`;

  return (
    <View style={{ width: DIAM, height: DIAM }}>
      {/* Gray track ring */}
      <View style={{
        position: 'absolute', width: DIAM, height: DIAM,
        borderRadius: R, borderWidth: STROKE, borderColor: '#E0DDD8',
      }} />

      {/* Right-half fill: pivot rotates CCW, sweeping fill into the right clip */}
      <View style={{
        position: 'absolute', right: 0, top: 0,
        width: R, height: DIAM, overflow: 'hidden',
      }}>
        <View style={{
          position: 'absolute', left: -R, top: 0,
          width: DIAM, height: DIAM,
          transform: [{ rotate: rightRotate }],
        }}>
          <View style={{
            position: 'absolute', left: 0, top: 0,
            width: R, height: DIAM, overflow: 'hidden',
          }}>
            <View style={{
              position: 'absolute', left: 0, top: 0,
              width: DIAM, height: DIAM,
              borderRadius: R, backgroundColor: colors.terracotta,
            }} />
          </View>
        </View>
      </View>

      {/* Left-half fill: same mechanism, mirrored horizontally */}
      <View style={{
        position: 'absolute', left: 0, top: 0,
        width: R, height: DIAM, overflow: 'hidden',
      }}>
        <View style={{
          position: 'absolute', left: 0, top: 0,
          width: DIAM, height: DIAM,
          transform: [{ rotate: leftRotate }],
        }}>
          <View style={{
            position: 'absolute', left: R, top: 0,
            width: R, height: DIAM, overflow: 'hidden',
          }}>
            <View style={{
              position: 'absolute', left: -R, top: 0,
              width: DIAM, height: DIAM,
              borderRadius: R, backgroundColor: colors.terracotta,
            }} />
          </View>
        </View>
      </View>

      {/* White hole creates the donut-stroke effect; fraction text sits inside */}
      <View style={{
        position: 'absolute',
        left: STROKE, top: STROKE,
        width: HOLE, height: HOLE,
        borderRadius: HOLE / 2,
        backgroundColor: colors.cardBg,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <Text
          style={{
            fontFamily: fonts.regular,
            fontSize: 8,
            color: colors.inkMuted,
            textAlign: 'center',
          }}
          numberOfLines={1}
        >
          {completed}/{total}
        </Text>
      </View>
    </View>
  );
}

export default function LearnTab() {
  const router = useRouter();
  const { introComplete, lessonComplete, lessonsWithNewCards, introHasNewCards } = useApp();
  const ds = getDataset();
  const [showLockMsg, setShowLockMsg] = useState(false);
  const [expandedIntro, setExpandedIntro] = useState(false);
  const [addCardVisible, setAddCardVisible] = useState(false);

  const introLessons = ds.intro.lessons;
  const firstIncompleteIdx = useMemo(
    () => introLessons.findIndex((l) => !lessonComplete[l.id]),
    [introLessons, lessonComplete]
  );

  const firstNewIntroLesson = useMemo(
    () => introLessons.find((l) => lessonsWithNewCards.has(l.id)) ?? null,
    [introLessons, lessonsWithNewCards]
  );

  const startLesson = (lesson: Lesson) => {
    router.push({ pathname: '/study', params: { mode: 'learn', lessonId: lesson.id } });
  };
  const startLessonOnlyNew = (lesson: Lesson) => {
    router.push({
      pathname: '/study',
      params: { mode: 'learn', lessonId: lesson.id, onlyNew: 'true' },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="learn-tab">
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Learn</Text>
          <Text style={styles.subtitle}>
            {introComplete ? 'All Categories' : 'Introduction'}
          </Text>
        </View>
        <Pressable
          onPress={() => setAddCardVisible(true)}
          hitSlop={12}
          style={styles.addBtn}
        >
          <Ionicons name="add" size={26} color={colors.terracotta} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {/* Intro: 16 lesson cards OR a single completed summary card */}
        {introComplete ? (
          <>
            {(() => {
              const SummaryContainer: any = introHasNewCards ? Pressable : View;
              const summaryProps = introHasNewCards
                ? {
                    onPress: () => firstNewIntroLesson && startLessonOnlyNew(firstNewIntroLesson),
                    testID: 'intro-summary',
                  }
                : { testID: 'intro-summary' };
              return (
                <SummaryContainer style={styles.lessonCard} {...summaryProps}>
                  <View style={styles.lessonHeader}>
                    <Text style={styles.lessonNumber}>Intro</Text>
                    <View style={styles.headerRightRow}>
                      {introHasNewCards && (
                        <View style={styles.newBadge} testID="intro-new-badge">
                          <Text style={styles.newBadgeLabel}>New</Text>
                        </View>
                      )}
                      <Ionicons name="checkmark-circle" size={20} color={colors.terracotta} />
                    </View>
                  </View>
                  <Text style={styles.lessonTitle}>Introduction</Text>
                  <Text style={styles.lessonDesc}>16 lessons · Completed</Text>
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark" size={14} color={colors.goodInk} />
                    <Text style={styles.completedLabel}>Completed</Text>
                  </View>
                </SummaryContainer>
              );
            })()}

            {/* Expanded individual intro lesson list — visible only when the
                user has tapped the summary card AND new cards still exist
                somewhere in the intro. Once introHasNewCards flips back to
                false, this disappears regardless of expandedIntro state. */}
            {expandedIntro && introHasNewCards &&
              introLessons.map((lesson) => {
                const completed = !!lessonComplete[lesson.id];
                const hasNew = lessonsWithNewCards.has(lesson.id);
                const Tappable: any = (completed && hasNew) ? Pressable : View;
                const tappProps = (completed && hasNew)
                  ? {
                      onPress: () => startLessonOnlyNew(lesson),
                      testID: `intro-expanded-${lesson.id}`,
                    }
                  : { testID: `intro-expanded-${lesson.id}` };
                return (
                  <Tappable
                    key={lesson.id}
                    style={[
                      styles.lessonCard,
                      !completed && styles.lessonFuture,
                    ]}
                    {...tappProps}
                  >
                    <View style={styles.lessonHeader}>
                      <Text style={styles.lessonNumber}>Lesson {lesson.number}</Text>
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
                    <Text style={styles.lessonDesc}>{lesson.description}</Text>
                    {completed && (
                      <View style={styles.completedBadge}>
                        <Ionicons name="checkmark" size={14} color={colors.goodInk} />
                        <Text style={styles.completedLabel}>Completed</Text>
                      </View>
                    )}
                  </Tappable>
                );
              })}
          </>
        ) : (
          introLessons.map((lesson, idx) => {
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
          })
        )}

        {/* Library categories: only after intro is complete. */}
        {introComplete &&
          ds.library.categories.map((cat) => (
            <View key={cat.id} style={styles.catBlock} testID={`cat-${cat.id}`}>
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
                      <View key={sec.id} style={styles.secCard} testID={`sec-${sec.id}`}>
                        <View style={styles.lessonHeader}>
                          <Text style={styles.secTitle}>{sec.title}</Text>
                          <Text style={styles.comingSoonBadge}>Coming Soon</Text>
                        </View>
                        <Text style={styles.lessonDesc}>{sec.description}</Text>
                      </View>
                    );
                  }
                  const secCompleted = sec.lessons.filter((l) => !!lessonComplete[l.id]).length;
                  return (
                    <Pressable
                      key={sec.id}
                      onPress={() => router.push(`/section/${sec.id}`)}
                      style={styles.secCard}
                      testID={`sec-${sec.id}`}
                    >
                      <View style={styles.secCardRow}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.secTitle} numberOfLines={2}>{sec.title}</Text>
                          <Text style={styles.libLessonMeta}>
                            {sec.lessons.length} {sec.lessons.length === 1 ? 'lesson' : 'lessons'}
                          </Text>
                        </View>
                        <SectionProgressRing completed={secCompleted} total={sec.lessons.length} />
                      </View>
                    </Pressable>
                  );
                })}
            </View>
          ))}

        {/* Locked "All Categories" button — only while the intro is in
            progress. Once intro is complete, the library renders inline
            above and this button is hidden entirely. */}
        {!introComplete && (
          <>
            <Pressable
              onPress={() => setShowLockMsg(true)}
              style={[styles.libraryBtn, styles.libraryBtnLocked]}
              testID="all-categories"
            >
              <Ionicons name="lock-closed" size={18} color={colors.inkFaint} />
              <Text style={[styles.libraryBtnLabel, styles.libraryBtnLabelLocked]}>
                All Categories
              </Text>
            </Pressable>
            {showLockMsg && (
              <Text style={styles.lockMsg} testID="lock-message">
                Complete all 16 lessons to unlock the full library.
              </Text>
            )}
          </>
        )}
      </ScrollView>

      <AddCardSheet visible={addCardVisible} onClose={() => setAddCardVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addBtn: {
    padding: 4,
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
  secCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
