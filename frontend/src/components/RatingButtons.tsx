import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../theme';
import { projectInterval, Rating, SM2Record } from '../store/sm2';

interface Props {
  record: SM2Record;
  onRate: (r: Rating) => void;
}

export default function RatingButtons({ record, onRate }: Props) {
  const items: { rating: Rating; label: string; bg: string; ink: string; testID: string }[] = [
    { rating: 'again', label: 'Again', bg: colors.againBg, ink: colors.againInk, testID: 'btn-again' },
    { rating: 'hard', label: 'Hard', bg: colors.hardBg, ink: colors.hardInk, testID: 'btn-hard' },
    { rating: 'good', label: 'Good', bg: colors.goodBg, ink: colors.goodInk, testID: 'btn-good' },
    { rating: 'easy', label: 'Easy', bg: colors.easyBg, ink: colors.easyInk, testID: 'btn-easy' },
  ];

  return (
    <View style={styles.row} testID="rating-buttons">
      {items.map((it) => {
        const interval = projectInterval(record, it.rating);
        return (
          <Pressable
            key={it.rating}
            onPress={() => onRate(it.rating)}
            style={({ pressed }) => [
              styles.btn,
              { backgroundColor: it.bg },
              pressed && { opacity: 0.65 },
            ]}
            testID={it.testID}
          >
            <Text style={[styles.interval, { color: it.ink }]}>{interval}</Text>
            <Text style={[styles.label, { color: it.ink }]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    width: '100%',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  btn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  interval: {
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 0.4,
    opacity: 0.85,
    marginBottom: 2,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
