import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, fonts, radius, spacing } from '../src/theme';
import { useApp } from '../src/store/AppContext';
import { posthog } from '../src/analytics';

const screens = [
  null, // index 0 — profile selection screen handled separately
  {
    title: 'Learn once, review forever.',
    body:
      "Work through lessons to learn new phrases. Come back each day to review what you've studied. The more you review, the less often a card comes back — until it's permanent memory.",
  },
  {
    title: 'How it works.',
    body:
      'Tap a card to reveal the Spanish. Then rate how well you knew it.',
    showRatings: true,
    sub:
      'The better you know a card, the longer it waits before coming back — from minutes, to days, to weeks, to months.',
  },
  {
    title: 'Start small.',
    body:
      'Every card you add today becomes a review tomorrow. Add a little each day and let your queue stay manageable.',
  },
  {
    title: "You can suspend any card you don't need.",
    body:
      'Long press a card during review to hide it from your queue.',
  },
];

export default function Onboarding() {
  const router = useRouter();
  const { setProfile, finishOnboarding } = useApp();
  const [step, setStep] = useState(0);
  const [profile, setLocalProfile] = useState<string | null>(null);

  const next = async () => {
    if (step === 0) {
      if (!profile) return;
      await setProfile(profile);
      setStep(1);
      return;
    }
    if (step >= screens.length - 1) {
      await finishOnboarding();
      posthog.capture('onboarding_completed', { role: profile ?? 'unknown' });
      router.replace('/(tabs)/learn');
      return;
    }
    setStep(step + 1);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.dots}>
        {screens.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === step && styles.dotActive]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 && (
          <View testID="onboarding-profile">
            <Text style={styles.title}>What best describes you?</Text>
            <Pressable
              onPress={() => setLocalProfile('dentist')}
              style={[
                styles.choice,
                profile === 'dentist' && styles.choiceActive,
              ]}
              testID="profile-dentist"
            >
              <Text style={[
                styles.choiceLabel,
                profile === 'dentist' && styles.choiceLabelActive,
              ]}>Dentist</Text>
              <Text style={styles.choiceSub}>I see patients and need clinical Spanish today.</Text>
            </Pressable>
            <Pressable
              onPress={() => setLocalProfile('dental_student')}
              style={[
                styles.choice,
                profile === 'dental_student' && styles.choiceActive,
              ]}
              testID="profile-dental_student"
            >
              <Text style={[
                styles.choiceLabel,
                profile === 'dental_student' && styles.choiceLabelActive,
              ]}>Dental Student</Text>
              <Text style={styles.choiceSub}>I'm training to become a dentist.</Text>
            </Pressable>
            <Pressable
              onPress={() => setLocalProfile('hygienist')}
              style={[
                styles.choice,
                profile === 'hygienist' && styles.choiceActive,
              ]}
              testID="profile-hygienist"
            >
              <Text style={[
                styles.choiceLabel,
                profile === 'hygienist' && styles.choiceLabelActive,
              ]}>Dental Hygienist</Text>
              <Text style={styles.choiceSub}>I provide preventive care and patient education.</Text>
            </Pressable>
            <Pressable
              onPress={() => setLocalProfile('hygiene_student')}
              style={[
                styles.choice,
                profile === 'hygiene_student' && styles.choiceActive,
              ]}
              testID="profile-hygiene_student"
            >
              <Text style={[
                styles.choiceLabel,
                profile === 'hygiene_student' && styles.choiceLabelActive,
              ]}>Hygiene Student</Text>
              <Text style={styles.choiceSub}>I'm training to become a dental hygienist.</Text>
            </Pressable>
            <Pressable
              onPress={() => setLocalProfile('assistant')}
              style={[
                styles.choice,
                profile === 'assistant' && styles.choiceActive,
              ]}
              testID="profile-assistant"
            >
              <Text style={[
                styles.choiceLabel,
                profile === 'assistant' && styles.choiceLabelActive,
              ]}>Dental Assistant</Text>
              <Text style={styles.choiceSub}>I assist chairside and work directly with patients.</Text>
            </Pressable>
          </View>
        )}

        {step > 0 && (
          <View>
            <Text style={styles.title}>{screens[step]!.title}</Text>
            <Text style={styles.bodyText}>{screens[step]!.body}</Text>
            {screens[step]!.showRatings && (
              <View style={styles.miniRatings}>
                <View style={[styles.miniBtn, { backgroundColor: colors.againBg }]}>
                  <Text style={[styles.miniLabel, { color: colors.againInk }]}>Again</Text>
                </View>
                <View style={[styles.miniBtn, { backgroundColor: colors.hardBg }]}>
                  <Text style={[styles.miniLabel, { color: colors.hardInk }]}>Hard</Text>
                </View>
                <View style={[styles.miniBtn, { backgroundColor: colors.goodBg }]}>
                  <Text style={[styles.miniLabel, { color: colors.goodInk }]}>Good</Text>
                </View>
                <View style={[styles.miniBtn, { backgroundColor: colors.easyBg }]}>
                  <Text style={[styles.miniLabel, { color: colors.easyInk }]}>Easy</Text>
                </View>
              </View>
            )}
            {!!screens[step]!.sub && (
              <Text style={styles.bodySub}>{screens[step]!.sub}</Text>
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 && (
          <Pressable onPress={() => setStep(step - 1)} hitSlop={12}>
            <Text style={styles.back}>Back</Text>
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={next}
          style={[
            styles.cta,
            step === 0 && !profile && styles.ctaDisabled,
          ]}
          disabled={step === 0 && !profile}
          testID="onboarding-next"
        >
          <Text style={styles.ctaLabel}>
            {step === screens.length - 1 ? 'Start Learning' : 'Continue'}
          </Text>
        </Pressable>
      </View>
      {step === screens.length - 1 && (
        <Pressable
          onPress={() => Linking.openURL('https://www.notion.so/Privacy-Policy-36131b1faf0480759697e23f4434389c?source=copy_link')}
          style={styles.privacyLink}
        >
          <Text style={styles.privacyText}>Privacy Policy</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.divider,
  },
  dotActive: {
    backgroundColor: colors.terracotta,
    width: 18,
  },
  body: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 32,
    color: colors.ink,
    lineHeight: 40,
    marginBottom: spacing.lg,
  },
  bodyText: {
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.inkSoft,
    lineHeight: 26,
    marginBottom: spacing.lg,
  },
  bodySub: {
    fontFamily: fonts.italic,
    fontSize: 14,
    color: colors.inkMuted,
    lineHeight: 22,
    marginTop: spacing.md,
  },
  choice: {
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.md,
  },
  choiceActive: {
    borderColor: colors.terracotta,
    backgroundColor: '#FFF5EE',
  },
  choiceLabel: {
    fontFamily: fonts.semibold,
    fontSize: 22,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  choiceLabelActive: { color: colors.terracottaInk },
  choiceSub: {
    fontFamily: fonts.italic,
    fontSize: 13,
    color: colors.inkMuted,
  },
  miniRatings: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
  miniBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  miniLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  back: {
    fontFamily: fonts.medium,
    color: colors.inkMuted,
    fontSize: 15,
  },
  cta: {
    backgroundColor: colors.terracotta,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
  },
  ctaDisabled: { opacity: 0.4 },
  ctaLabel: {
    fontFamily: fonts.semibold,
    color: '#fff',
    fontSize: 16,
    letterSpacing: 0.3,
  },
  privacyLink: {
    alignSelf: 'center',
    paddingBottom: spacing.sm,
    paddingTop: 2,
  },
  privacyText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.inkFaint,
    textDecorationLine: 'underline',
  },
});
