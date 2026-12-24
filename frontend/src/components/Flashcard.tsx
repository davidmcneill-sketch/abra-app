import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Volume2 } from 'lucide-react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { RawCard } from '../data/types';
import { colors, fonts, radius, spacing } from '../theme';

interface Props {
  card: RawCard;
  flipped: boolean;
  onTapToFlip: () => void;
  onAgain: () => void;
  onGood: () => void;
  onLongPress: () => void;
  onPlayAudio?: () => void;
  // Tutorial highlight target callbacks
  onMeasureCard?: (x: number, y: number, w: number, h: number) => void;
  onMeasureLeftZone?: (x: number, y: number, w: number, h: number) => void;
}

export default function Flashcard({
  card,
  flipped,
  onTapToFlip,
  onAgain,
  onGood,
  onLongPress,
  onPlayAudio,
  onMeasureCard,
  onMeasureLeftZone,
}: Props) {
  const flip = useSharedValue(0);

  useEffect(() => {
    flip.value = withTiming(flipped ? 1 : 0, {
      duration: flipped ? 520 : 0, // No animation when going back to face-down
      easing: Easing.inOut(Easing.cubic),
    });
  }, [flipped, flip]);

  const frontStyle = useAnimatedStyle(() => {
    const rotate = interpolate(flip.value, [0, 1], [0, 180]);
    const opacity = flip.value < 0.5 ? 1 : 0;
    return {
      transform: [
        { perspective: 1000 },
        { rotateY: `${rotate}deg` },
      ],
      opacity,
    };
  });
  const backStyle = useAnimatedStyle(() => {
    const rotate = interpolate(flip.value, [0, 1], [180, 360]);
    return {
      transform: [
        { perspective: 1000 },
        { rotateY: `${rotate}deg` },
      ],
    };
  });

  const isPatient = card.type === 'patient' || card.type === 'patient_response';
  const cardTint = isPatient ? colors.patientTint : colors.cardBg;

  const handleLongPress = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    onLongPress();
  };

  return (
    <View
      style={styles.wrapper}
      onLayout={(e) => {
        const { x, y, width, height } = e.nativeEvent.layout;
        onMeasureCard?.(x, y, width, height);
      }}
      testID="flashcard"
    >
      {/* FRONT */}
      <Animated.View style={[styles.face, { backgroundColor: cardTint }, frontStyle]}>
        <Pressable
          onPress={onTapToFlip}
          onLongPress={handleLongPress}
          delayLongPress={500}
          style={styles.faceInner}
          testID="flashcard-front-tap"
        >
          <Text style={styles.faceLabel}>
            {isPatient ? 'Patient says' : 'You say'}
          </Text>
          <Text style={isPatient ? styles.frontPrimaryLg : styles.frontPrimary}>
            {isPatient ? card.spanish : card.english}
          </Text>
          <Text style={styles.tapHint}>Tap to reveal</Text>
        </Pressable>
      </Animated.View>

      {/* BACK — only rendered when user has tapped to flip. Removed from
          render tree entirely otherwise so the Spanish answer can never
          appear before flip is triggered. */}
      {flipped && (
        <Animated.View
          style={[styles.face, styles.backFace, { backgroundColor: cardTint }, backStyle]}
        >
          {/* Content layer (lower zIndex) */}
          <View style={styles.backContent} pointerEvents="none">
            {isPatient ? (
              <>
                <Text style={styles.backLabelTopRight}>What you'll hear</Text>
                <Text style={styles.backEnglish}>{card.english}</Text>
                <Text style={styles.spanishMutedSmall}>{card.spanish}</Text>
                {!!card.pronunciation && (
                  <Text style={styles.pronunciation}>{card.pronunciation}</Text>
                )}
                {!!card.tip && <Text style={styles.tip}>{card.tip}</Text>}
              </>
            ) : (
              <>
                <Text style={styles.faceLabel}>You say</Text>
                <Text style={styles.spanishLarge}>{card.spanish}</Text>
                {!!card.pronunciation && (
                  <Text style={styles.pronunciation}>{card.pronunciation}</Text>
                )}
                {!!card.tip && <Text style={styles.tip}>{card.tip}</Text>}
                {card.examples && card.examples.length > 0 && (
                  <View style={styles.whatYouHear}>
                    <Text style={styles.whatYouHearLabel}>Use it with</Text>
                    {card.examples.map((it, i) => (
                      <View key={i} style={styles.whatYouHearRow}>
                        <Text style={styles.whatYouHearSp}>{it.spanish}</Text>
                        <Text style={styles.whatYouHearDot}> · </Text>
                        <Text style={styles.whatYouHearEn}>{it.english}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {card.what_you_hear && card.what_you_hear.length > 0 && (
                  <View style={styles.whatYouHear}>
                    <Text style={styles.whatYouHearLabel}>What you'll hear</Text>
                    {card.what_you_hear.map((it, i) => (
                      <View key={i} style={styles.whatYouHearRow}>
                        <Text style={styles.whatYouHearSp}>{it.spanish}</Text>
                        <Text style={styles.whatYouHearDot}> · </Text>
                        <Text style={styles.whatYouHearEn}>{it.english}</Text>
                      </View>
                    ))}
                  </View>
                )}
                <Text style={styles.englishFooter}>{card.english}</Text>
              </>
            )}
          </View>

          {/* Gesture zones — full card height, on top of everything */}
          <View style={styles.zoneRow} pointerEvents="box-none">
            <Pressable
              onPress={onAgain}
              onLongPress={handleLongPress}
              delayLongPress={500}
              style={styles.zoneLeft}
              testID="zone-again"
            />
            <Pressable
              onPress={onGood}
              onLongPress={handleLongPress}
              delayLongPress={500}
              style={styles.zoneRight}
              onLayout={(e) => {
                const { x, y, width, height } = e.nativeEvent.layout;
                onMeasureLeftZone?.(x, y, width, height);
              }}
              testID="zone-good"
            />
          </View>

          {/* Speaker replay — box-none so only the icon itself intercepts touches;
              gesture zones remain operative everywhere except directly on the button */}
          {!!onPlayAudio && (
            <View style={styles.speakerLayer} pointerEvents="box-none">
              <Pressable
                style={styles.speakerBtn}
                onPress={onPlayAudio}
                testID="card-speaker-btn"
              >
                <Volume2 size={18} color={colors.terracotta} />
              </Pressable>
            </View>
          )}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    aspectRatio: 0.7,
    maxHeight: 520,
  },
  face: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: radius.xl,
    backfaceVisibility: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
    overflow: 'hidden',
  },
  backFace: {},
  faceInner: {
    flex: 1,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceLabel: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 13,
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  frontPrimary: {
    fontFamily: fonts.semibold,
    color: colors.ink,
    fontSize: 30,
    textAlign: 'center',
    lineHeight: 40,
  },
  frontPrimaryLg: {
    fontFamily: fonts.semibold,
    color: colors.terracottaInk,
    fontSize: 32,
    textAlign: 'center',
    lineHeight: 42,
  },
  tapHint: {
    position: 'absolute',
    bottom: spacing.lg,
    fontFamily: fonts.italic,
    color: colors.inkFaint,
    fontSize: 12,
  },
  backContent: {
    flex: 1,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  spanishLarge: {
    fontFamily: fonts.semibold,
    color: colors.ink,
    fontSize: 34,
    textAlign: 'center',
    lineHeight: 44,
    marginBottom: spacing.sm,
  },
  spanishMutedSmall: {
    fontFamily: fonts.regular,
    color: colors.inkMuted,
    fontSize: 16,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  backEnglish: {
    fontFamily: fonts.semibold,
    color: colors.ink,
    fontSize: 28,
    textAlign: 'center',
    lineHeight: 36,
  },
  pronunciation: {
    fontFamily: fonts.medium,
    color: colors.terracotta,
    fontSize: 15,
    textAlign: 'center',
    marginTop: spacing.sm,
    letterSpacing: 0.3,
  },
  tip: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    lineHeight: 19,
  },
  whatYouHear: {
    marginTop: spacing.lg,
    width: '100%',
    paddingHorizontal: spacing.sm,
  },
  whatYouHearLabel: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
    textAlign: 'left',
  },
  whatYouHearRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  whatYouHearSp: {
    fontFamily: fonts.medium,
    color: colors.ink,
    fontSize: 13,
  },
  whatYouHearDot: {
    color: colors.inkFaint,
    fontSize: 13,
  },
  whatYouHearEn: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 13,
    flexShrink: 1,
  },
  englishFooter: {
    position: 'absolute',
    bottom: spacing.md,
    fontFamily: fonts.italic,
    color: colors.inkFaint,
    fontSize: 12,
  },
  backLabelTopRight: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    fontFamily: fonts.italic,
    color: colors.terracotta,
    fontSize: 11,
    letterSpacing: 0.5,
    opacity: 0.8,
  },
  zoneRow: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    flexDirection: 'row',
    zIndex: 10,
    elevation: 10,
  },
  zoneLeft: {
    width: '35%',
    height: '100%',
  },
  zoneRight: {
    flex: 1,
    height: '100%',
  },
  speakerLayer: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 20,
    elevation: 20,
  },
  speakerBtn: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    padding: spacing.xs,
    opacity: 0.7,
  },
});
