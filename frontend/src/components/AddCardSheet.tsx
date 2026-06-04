import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useApp } from '../store/AppContext';
import { colors, fonts, radius, spacing } from '../theme';
import { CustomCard } from '../data/types';
import { posthog } from '../analytics';

export default function AddCardSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { addCustomCard, profileType } = useApp();
  const [english, setEnglish] = useState('');
  const [spanish, setSpanish] = useState('');
  const [pronunciation, setPronunciation] = useState('');
  const [tip, setTip] = useState('');
  const [suggest, setSuggest] = useState(true);

  const translateY = useRef(new Animated.Value(900)).current;

  const doClose = useCallback(() => {
    Animated.timing(translateY, {
      toValue: 900,
      duration: 220,
      useNativeDriver: true,
    }).start(() => {
      translateY.setValue(900);
      onClose();
    });
  }, [translateY, onClose]);

  const doCloseRef = useRef(doClose);
  doCloseRef.current = doClose;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) => gs.dy > 5,
      onPanResponderMove: (_, gs) => {
        if (gs.dy > 0) translateY.setValue(gs.dy);
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dy > 80 || gs.vy > 0.5) {
          doCloseRef.current();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            friction: 8,
            tension: 100,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (visible) {
      translateY.setValue(900);
      Animated.spring(translateY, {
        toValue: 0,
        friction: 9,
        tension: 120,
        useNativeDriver: true,
      }).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const reset = () => {
    setEnglish('');
    setSpanish('');
    setPronunciation('');
    setTip('');
    setSuggest(true);
  };

  const handleClose = () => {
    reset();
    doClose();
  };

  const handleSave = async () => {
    if (!english.trim() || !spanish.trim()) return;
    const id = `custom_${Date.now()}`;
    const card: CustomCard = {
      id,
      english: english.trim(),
      spanish: spanish.trim(),
      pronunciation: pronunciation.trim(),
      tip: tip.trim(),
      createdAt: Date.now(),
    };
    await addCustomCard(card);
    posthog.capture('custom_card_created', { suggest_toggled: suggest });
    if (suggest) {
      const role = profileType ?? 'Unknown';
      const subject = encodeURIComponent('Card Suggestion');
      const body = encodeURIComponent(
        `English: ${card.english}\nSpanish: ${card.spanish}` +
          `\nPronunciation: ${card.pronunciation || 'N/A'}` +
          `\nTip: ${card.tip || 'N/A'}` +
          `\nRole: ${role}`
      );
      try {
        await Linking.openURL(
          `mailto:dave@tryabra.com?subject=${subject}&body=${body}`
        );
      } catch {}
    }
    reset();
    doClose();
  };

  const canSave = english.trim().length > 0 && spanish.trim().length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <Animated.View
          style={[styles.sheet, { transform: [{ translateY }] }]}
        >
          <View style={styles.handleArea} {...panResponder.panHandlers}>
            <View style={styles.handle} />
          </View>

          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Add Card</Text>
            <Pressable onPress={handleClose} hitSlop={12}>
              <Text style={styles.cancelLabel}>Cancel</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.fieldLabel}>
              English <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              value={english}
              onChangeText={setEnglish}
              placeholder="Open your mouth"
              placeholderTextColor={colors.inkFaint}
              style={styles.input}
              returnKeyType="next"
            />

            <Text style={styles.fieldLabel}>
              Spanish <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              value={spanish}
              onChangeText={setSpanish}
              placeholder="Abra la boca"
              placeholderTextColor={colors.inkFaint}
              style={styles.input}
              returnKeyType="next"
            />

            <Text style={styles.fieldLabel}>Pronunciation</Text>
            <TextInput
              value={pronunciation}
              onChangeText={setPronunciation}
              placeholder="e.g. ah-BRAY la BOH-kah"
              placeholderTextColor={colors.inkFaint}
              style={styles.input}
              returnKeyType="next"
            />

            <Text style={styles.fieldLabel}>Tip</Text>
            <TextInput
              value={tip}
              onChangeText={setTip}
              placeholder="Optional note..."
              placeholderTextColor={colors.inkFaint}
              style={[styles.input, styles.inputMultiline]}
              multiline
              numberOfLines={3}
            />

            <View style={styles.toggleRow}>
              <View style={{ flex: 1, paddingRight: spacing.md }}>
                <Text style={styles.toggleLabel}>Suggest this card to Abra</Text>
                <Text style={styles.toggleSubtext}>
                  Help us add phrases for everyone.
                </Text>
              </View>
              <Switch
                value={suggest}
                onValueChange={setSuggest}
                trackColor={{ false: colors.divider, true: colors.terracottaSoft }}
                thumbColor={suggest ? colors.terracotta : colors.inkFaint}
              />
            </View>
          </ScrollView>

          <Pressable
            onPress={handleSave}
            disabled={!canSave}
            style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
          >
            <Text style={styles.saveBtnLabel}>Save</Text>
          </Pressable>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20,12,4,0.45)',
  },
  sheet: {
    backgroundColor: colors.cardBg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '72%',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 16,
  },
  handleArea: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.divider,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  sheetTitle: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: colors.ink,
  },
  cancelLabel: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.terracotta,
  },
  formScroll: {
    flexGrow: 0,
  },
  formContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  fieldLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.inkSoft,
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  required: {
    color: colors.terracotta,
  },
  input: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  inputMultiline: {
    minHeight: 72,
    textAlignVertical: 'top',
    paddingTop: spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  toggleLabel: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ink,
  },
  toggleSubtext: {
    fontFamily: fonts.italic,
    fontSize: 12,
    color: colors.inkMuted,
    marginTop: 2,
  },
  saveBtn: {
    margin: spacing.lg,
    marginTop: spacing.md,
    backgroundColor: colors.terracotta,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnLabel: {
    fontFamily: fonts.semibold,
    color: '#fff',
    fontSize: 15,
    letterSpacing: 0.3,
  },
});
