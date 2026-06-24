import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, fonts, radius, spacing } from '../src/theme';
import { useApp } from '../src/store/AppContext';
import { posthog } from '../src/analytics';
import { Storage } from '../src/store/storage';

// Steps 0–3: data-collection screens (role, spanish level, patient frequency, learning goal)
// Steps 4–7: informational screens (screens[1] through screens[4])
const TOTAL_STEPS = 8;
const INFO_STEP_OFFSET = 3; // screens[step - INFO_STEP_OFFSET] for steps 4–7

const screens = [
  null, // index 0 — placeholder; profile selection is rendered separately
  {
    title: "Language is a clinical skill.",
    quote:
      '"If you talk to a man in a language he understands, that goes to his head. If you talk to him in his language, that goes to his heart."',
    quoteAttribution: '— Nelson Mandela',
    body:
      "Achieving fluency in a new language is an ambitious task that takes years. That is not the goal of Abra. A few dozen phrases allow you to greet a patient and give chairside commands to keep the appointment running smoothly alongside a translator. A few hundred and you can start running an appointment on your own. That's a much more attainable goal!",
  },
  {
    title: 'Tap, reveal, rate.',
    body:
      'Tap a card to see the Spanish. Rate how well you knew it, and the app handles the rest.',
    showRatings: true,
    sub:
      'The better you know a card, the longer it waits before you see it again. Minutes become days, days become weeks, weeks become months.',
  },
  {
    title: 'Learn once, review forever.',
    body:
      "Work through a lesson and those phrases enter your review queue. Come back each day and the app shows you what you're about to forget, right before you forget it. A few minutes a day is enough to make it stick.",
  },
  {
    title: 'Add a little each day.',
    body:
      'Every card you learn today comes back tomorrow. Start with one lesson and let your queue build at a pace you can keep up with.',
  },
];

const SPANISH_LEVEL_OPTIONS = [
  'No Spanish at all',
  'A few words and phrases',
  'Can get by in basic conversations',
  'Conversational but not fluent',
  'Fluent or near-fluent',
];

const PATIENT_FREQUENCY_OPTIONS = [
  'Rarely or never yet',
  'A few times a month',
  'A few times a week',
  'Almost every day',
];

const LEARNING_GOAL_OPTIONS = [
  'I want to greet patients and introduce myself',
  'I want to give basic chairside commands without an interpreter',
  'I want to handle a full appointment without an interpreter',
  'Other',
];

export default function Onboarding() {
  const router = useRouter();
  const { setProfile, finishOnboarding } = useApp();
  const [step, setStep] = useState(0);
  const [profile, setLocalProfile] = useState<string | null>(null);
  const [spanishLevel, setSpanishLevel] = useState<string | null>(null);
  const [patientFrequency, setPatientFrequency] = useState<string | null>(null);
  const [learningGoal, setLearningGoal] = useState<string | null>(null);

  const next = async () => {
    if (step === 0) {
      if (!profile) return;
      await setProfile(profile);
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!spanishLevel) return;
      await AsyncStorage.setItem('onboarding_spanish_level', spanishLevel);
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!patientFrequency) return;
      await AsyncStorage.setItem('onboarding_patient_frequency', patientFrequency);
      setStep(3);
      return;
    }
    if (step === 3) {
      if (!learningGoal) return;
      await AsyncStorage.setItem('onboarding_learning_goal', learningGoal);
      setStep(4);
      return;
    }
    if (step >= TOTAL_STEPS - 1) {
      await finishOnboarding();
      const userId = await Storage.getUserId();
      posthog.identify(userId, {
        role: profile ?? 'unknown',
        spanish_level: spanishLevel ?? '',
        patient_frequency: patientFrequency ?? '',
        learning_goal: learningGoal ?? '',
      });
      posthog.capture('onboarding_completed', {
        role: profile ?? 'unknown',
        spanish_level: spanishLevel ?? '',
        patient_frequency: patientFrequency ?? '',
        learning_goal: learningGoal ?? '',
      });
      router.replace('/(tabs)/learn');
      return;
    }
    setStep(step + 1);
  };

  const ctaDisabled =
    (step === 0 && !profile) ||
    (step === 1 && !spanishLevel) ||
    (step === 2 && !patientFrequency) ||
    (step === 3 && !learningGoal);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.dots}>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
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
            </Pressable>
          </View>
        )}

        {step === 1 && (
          <View>
            <Text style={styles.title}>How much Spanish do you know?</Text>
            {SPANISH_LEVEL_OPTIONS.map((option) => (
              <Pressable
                key={option}
                onPress={() => setSpanishLevel(option)}
                style={[
                  styles.choice,
                  spanishLevel === option && styles.choiceActive,
                ]}
              >
                <Text style={[
                  styles.surveyChoiceLabel,
                  spanishLevel === option && styles.choiceLabelActive,
                ]}>{option}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={styles.title}>How often do you see Spanish-speaking patients?</Text>
            {PATIENT_FREQUENCY_OPTIONS.map((option) => (
              <Pressable
                key={option}
                onPress={() => setPatientFrequency(option)}
                style={[
                  styles.choice,
                  patientFrequency === option && styles.choiceActive,
                ]}
              >
                <Text style={[
                  styles.surveyChoiceLabel,
                  patientFrequency === option && styles.choiceLabelActive,
                ]}>{option}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={styles.title}>What's your goal?</Text>
            {LEARNING_GOAL_OPTIONS.map((option) => (
              <Pressable
                key={option}
                onPress={() => setLearningGoal(option)}
                style={[
                  styles.choice,
                  learningGoal === option && styles.choiceActive,
                ]}
              >
                <Text style={[
                  styles.surveyChoiceLabel,
                  learningGoal === option && styles.choiceLabelActive,
                ]}>{option}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {step >= 4 && (
          <View>
            <Text style={styles.title}>{screens[step - INFO_STEP_OFFSET]!.title}</Text>
            {!!screens[step - INFO_STEP_OFFSET]!.quote && (
              <View style={styles.quoteBlock}>
                <Text style={styles.quoteText}>{screens[step - INFO_STEP_OFFSET]!.quote}</Text>
                <Text style={styles.quoteAttr}>{screens[step - INFO_STEP_OFFSET]!.quoteAttribution}</Text>
              </View>
            )}
            <Text style={styles.bodyText}>{screens[step - INFO_STEP_OFFSET]!.body}</Text>
            {screens[step - INFO_STEP_OFFSET]!.showRatings && (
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
            {!!screens[step - INFO_STEP_OFFSET]!.sub && (
              <Text style={styles.bodySub}>{screens[step - INFO_STEP_OFFSET]!.sub}</Text>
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
            ctaDisabled && styles.ctaDisabled,
          ]}
          disabled={ctaDisabled}
          testID="onboarding-next"
        >
          <Text style={styles.ctaLabel}>
            {step === TOTAL_STEPS - 1 ? 'Start Learning' : 'Continue'}
          </Text>
        </Pressable>
      </View>
      {step === TOTAL_STEPS - 1 && (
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
  surveyChoiceLabel: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.ink,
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
  quoteBlock: {
    borderLeftWidth: 3,
    borderLeftColor: colors.terracotta,
    paddingLeft: spacing.md,
    marginLeft: spacing.xs,
    marginBottom: spacing.lg,
  },
  quoteText: {
    fontFamily: fonts.italic,
    fontSize: 15,
    color: colors.inkSoft,
    lineHeight: 24,
    marginBottom: spacing.xs,
  },
  quoteAttr: {
    fontFamily: fonts.italic,
    fontSize: 12,
    color: colors.inkMuted,
  },
});
