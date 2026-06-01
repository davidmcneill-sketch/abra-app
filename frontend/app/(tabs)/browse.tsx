import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useApp } from '../../src/store/AppContext';
import { colors, fonts, radius, spacing } from '../../src/theme';
import { getCardIndex, getDataset } from '../../src/data/dataset';
import { newRecord, statusLabel, timeUntilDueLabel } from '../../src/store/sm2';
import { CardIndexEntry, CustomCard } from '../../src/data/types';
import { posthog } from '../../src/analytics';

const K_BROWSE_TOOLTIP = 'browseTabTooltipSeen';

export default function BrowseTab() {
  const router = useRouter();
  const { records, toggleSuspend, customCards } = useApp();
  const [search, setSearch] = useState('');
  const [filterLessonId, setFilterLessonId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [detail, setDetail] = useState<CardIndexEntry | null>(null);
  const [addCardVisible, setAddCardVisible] = useState(false);
  const [tooltipVisible, setTooltipVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      posthog.capture('browse_tab_opened');
    }, [])
  );

  useEffect(() => {
    AsyncStorage.getItem(K_BROWSE_TOOLTIP).then((val) => {
      if (!val) setTooltipVisible(true);
    });
  }, []);

  const dismissTooltip = useCallback(() => {
    setTooltipVisible(false);
    AsyncStorage.setItem(K_BROWSE_TOOLTIP, 'true');
  }, []);

  const customCardIds = useMemo(() => new Set(customCards.map((c) => c.id)), [customCards]);

  const allEntries = useMemo(() => {
    const arr: CardIndexEntry[] = [];
    getCardIndex().forEach((e) => arr.push(e));
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customCards]); // re-derive when custom cards change (getCardIndex merges them)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((e) => {
      if (q) {
        const m =
          e.card.english.toLowerCase().includes(q) ||
          e.card.spanish.toLowerCase().includes(q);
        if (!m) return false;
      }
      if (filterLessonId) {
        const has = e.occurrences.some((o) => o.lessonId === filterLessonId);
        if (!has) return false;
      }
      return true;
    });
  }, [allEntries, search, filterLessonId]);

  const ds = getDataset();
  const allLessons = useMemo(() => {
    const out: { id: string; label: string }[] = [];
    ds.intro.lessons.forEach((l) =>
      out.push({ id: l.id, label: `Intro · ${l.title}` })
    );
    ds.library.categories.forEach((cat) =>
      cat.sections.forEach((sec) =>
        sec.lessons.forEach((l) =>
          out.push({ id: l.id, label: `${sec.title} · ${l.title}` })
        )
      )
    );
    return out;
  }, [ds]);

  const filterLabel = filterLessonId
    ? allLessons.find((l) => l.id === filterLessonId)?.label
    : 'All lessons';

  return (
    <SafeAreaView style={styles.container} edges={['top']} testID="browse-tab">
      <View style={styles.header}>
        <Text style={styles.title}>Browse</Text>
        <Pressable
          onPress={() => setAddCardVisible(true)}
          hitSlop={12}
          testID="add-card-btn"
          style={styles.addBtn}
        >
          <Ionicons name="add" size={26} color={colors.terracotta} />
        </Pressable>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search" size={16} color={colors.inkFaint} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search English or Spanish"
          placeholderTextColor={colors.inkFaint}
          style={styles.searchInput}
          testID="browse-search"
        />
      </View>

      <Pressable
        onPress={() => setPickerOpen(true)}
        style={styles.filterBtn}
        testID="filter-btn"
      >
        <Text style={styles.filterLabel} numberOfLines={1}>
          {filterLabel}
        </Text>
        <Ionicons name="chevron-down" size={14} color={colors.inkMuted} />
      </Pressable>

      <ScrollView
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {/* My Cards section row — only when custom cards exist */}
        {customCards.length > 0 && (
          <Pressable
            onPress={() => router.push('/my-cards')}
            style={styles.myCardsRow}
            testID="my-cards-row"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.myCardsTitle}>My Cards</Text>
              <Text style={styles.myCardsMeta}>
                {customCards.length} custom {customCards.length === 1 ? 'card' : 'cards'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.terracotta} />
          </Pressable>
        )}

        {filtered.length === 0 && (
          <Text style={styles.empty}>No cards match.</Text>
        )}
        {filtered.map((e) => {
          const rec = records[e.card.id] ?? newRecord(e.card.id, Date.now());
          const isCustom = customCardIds.has(e.card.id);
          return (
            <View key={e.card.id} style={styles.row} testID={`browse-card-${e.card.id}`}>
              <Pressable
                style={{ flex: 1 }}
                onPress={() => setDetail(e)}
              >
                <View style={styles.rowTop}>
                  <Text style={styles.rowEn} numberOfLines={1}>
                    {e.card.english}
                  </Text>
                  {isCustom && (
                    <View style={styles.customBadge}>
                      <Text style={styles.customBadgeLabel}>Custom</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.rowEs} numberOfLines={1}>
                  {e.card.spanish}
                </Text>
                <View style={styles.rowMeta}>
                  <Text style={styles.statusPill}>{statusLabel(rec)}</Text>
                  <Text style={styles.metaDot}>·</Text>
                  <Text style={styles.timeText}>
                    {timeUntilDueLabel(rec, Date.now())}
                  </Text>
                </View>
              </Pressable>
              <View style={styles.suspendCol}>
                <Text style={styles.suspendLabel}>
                  {rec.suspended ? 'Suspended' : 'Active'}
                </Text>
                <Switch
                  value={!rec.suspended}
                  onValueChange={() => toggleSuspend(e.card.id)}
                  trackColor={{ false: colors.divider, true: colors.terracottaSoft }}
                  thumbColor={rec.suspended ? colors.inkFaint : colors.terracotta}
                  testID={`suspend-${e.card.id}`}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.modalBack} onPress={() => setPickerOpen(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Filter</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              <Pressable
                onPress={() => {
                  setFilterLessonId(null);
                  setPickerOpen(false);
                }}
                style={styles.filterRow}
              >
                <Text style={styles.filterRowLabel}>All lessons</Text>
                {filterLessonId === null && (
                  <Ionicons name="checkmark" size={18} color={colors.terracotta} />
                )}
              </Pressable>
              {allLessons.map((l) => (
                <Pressable
                  key={l.id}
                  onPress={() => {
                    setFilterLessonId(l.id);
                    setPickerOpen(false);
                  }}
                  style={styles.filterRow}
                >
                  <Text style={styles.filterRowLabel} numberOfLines={1}>
                    {l.label}
                  </Text>
                  {filterLessonId === l.id && (
                    <Ionicons name="checkmark" size={18} color={colors.terracotta} />
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <CardDetailModal entry={detail} onClose={() => setDetail(null)} />
      <AddCardSheet
        visible={addCardVisible}
        onClose={() => setAddCardVisible(false)}
      />

      {tooltipVisible && (
        <Pressable
          onPress={dismissTooltip}
          style={tooltipStyles.wrap}
          testID="browse-tooltip"
        >
          <View style={tooltipStyles.align}>
            <View style={tooltipStyles.bubble}>
              <Text style={tooltipStyles.text}>Tap + to add your own cards</Text>
              <Text style={tooltipStyles.hint}>Tap to dismiss</Text>
            </View>
          </View>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

function CardDetailModal({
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
          <Text style={styles.detailType}>
            {entry.card.type === 'provider' ? 'You say' : 'Patient says'}
          </Text>
          <Text style={styles.detailSpanish}>{entry.card.spanish}</Text>
          <Text style={styles.detailEnglish}>{entry.card.english}</Text>
          {!!entry.card.pronunciation && (
            <Text style={styles.detailPron}>{entry.card.pronunciation}</Text>
          )}
          {!!entry.card.tip && <Text style={styles.detailTip}>{entry.card.tip}</Text>}
          {entry.card.what_you_hear && entry.card.what_you_hear.length > 0 && (
            <View style={{ marginTop: spacing.md }}>
              <Text style={styles.detailSectionLabel}>{"What you'll hear"}</Text>
              {entry.card.what_you_hear.map((it, i) => (
                <View key={i} style={styles.wyhRow}>
                  <Text style={styles.wyhSp}>{it.spanish}</Text>
                  <Text style={{ color: colors.inkFaint }}> · </Text>
                  <Text style={styles.wyhEn}>{it.english}</Text>
                </View>
              ))}
            </View>
          )}
          <View style={styles.detailMeta}>
            <Text style={styles.detailMetaLabel}>Status</Text>
            <Text style={styles.detailMetaValue}>{statusLabel(rec)}</Text>
          </View>
          <View style={styles.detailMeta}>
            <Text style={styles.detailMetaLabel}>Next review</Text>
            <Text style={styles.detailMetaValue}>
              {timeUntilDueLabel(rec, Date.now())}
            </Text>
          </View>
          <View style={styles.detailMeta}>
            <Text style={styles.detailMetaLabel}>Appears in</Text>
            <Text style={styles.detailMetaValue} numberOfLines={2}>
              {entry.occurrences.map((o) => o.lessonTitle).join(', ')}
            </Text>
          </View>
          <Pressable
            onPress={() => toggleSuspend(entry.card.id)}
            style={styles.suspendBtn}
          >
            <Text style={styles.suspendBtnLabel}>
              {rec.suspended ? 'Unsuspend' : 'Suspend'}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AddCardSheet({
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
  }, [visible]); // translateY is a stable Animated.Value ref — intentionally omitted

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
        style={sheetStyles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={sheetStyles.backdrop} onPress={handleClose} />
        <Animated.View
          style={[sheetStyles.sheet, { transform: [{ translateY }] }]}
        >
          {/* Drag handle */}
          <View style={sheetStyles.handleArea} {...panResponder.panHandlers}>
            <View style={sheetStyles.handle} />
          </View>

          <View style={sheetStyles.sheetHeader}>
            <Text style={sheetStyles.sheetTitle}>Add Card</Text>
            <Pressable onPress={handleClose} hitSlop={12}>
              <Text style={sheetStyles.cancelLabel}>Cancel</Text>
            </Pressable>
          </View>

          <ScrollView
            style={sheetStyles.formScroll}
            contentContainerStyle={sheetStyles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={sheetStyles.fieldLabel}>
              English <Text style={sheetStyles.required}>*</Text>
            </Text>
            <TextInput
              value={english}
              onChangeText={setEnglish}
              placeholder="Open your mouth"
              placeholderTextColor={colors.inkFaint}
              style={sheetStyles.input}
              returnKeyType="next"
            />

            <Text style={sheetStyles.fieldLabel}>
              Spanish <Text style={sheetStyles.required}>*</Text>
            </Text>
            <TextInput
              value={spanish}
              onChangeText={setSpanish}
              placeholder="Abra la boca"
              placeholderTextColor={colors.inkFaint}
              style={sheetStyles.input}
              returnKeyType="next"
            />

            <Text style={sheetStyles.fieldLabel}>Pronunciation</Text>
            <TextInput
              value={pronunciation}
              onChangeText={setPronunciation}
              placeholder="e.g. ah-BRAY la BOH-kah"
              placeholderTextColor={colors.inkFaint}
              style={sheetStyles.input}
              returnKeyType="next"
            />

            <Text style={sheetStyles.fieldLabel}>Tip</Text>
            <TextInput
              value={tip}
              onChangeText={setTip}
              placeholder="Optional note..."
              placeholderTextColor={colors.inkFaint}
              style={[sheetStyles.input, sheetStyles.inputMultiline]}
              multiline
              numberOfLines={3}
            />

            <View style={sheetStyles.toggleRow}>
              <View style={{ flex: 1, paddingRight: spacing.md }}>
                <Text style={sheetStyles.toggleLabel}>Suggest this card to Abra</Text>
                <Text style={sheetStyles.toggleSubtext}>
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
            style={[sheetStyles.saveBtn, !canSave && sheetStyles.saveBtnDisabled]}
          >
            <Text style={sheetStyles.saveBtnLabel}>Save</Text>
          </Pressable>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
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
  title: { fontFamily: fonts.bold, fontSize: 30, color: colors.ink },
  addBtn: {
    padding: 4,
  },
  searchRow: {
    marginHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.ink,
  },
  filterBtn: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterLabel: {
    fontFamily: fonts.italic,
    fontSize: 13,
    color: colors.inkMuted,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  myCardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
    gap: spacing.sm,
  },
  myCardsTitle: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  myCardsMeta: {
    fontFamily: fonts.italic,
    fontSize: 12,
    color: colors.inkMuted,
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
  modalCard: {
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    width: '100%',
    maxWidth: 480,
    padding: spacing.md,
  },
  modalTitle: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.ink,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  filterRowLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.ink,
    flex: 1,
    marginRight: spacing.md,
  },
  detailCard: {
    backgroundColor: colors.cardBg,
    borderRadius: radius.lg,
    width: '100%',
    maxWidth: 480,
    padding: spacing.lg,
  },
  detailType: {
    fontFamily: fonts.italic,
    fontSize: 12,
    color: colors.terracotta,
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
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
  detailSectionLabel: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  wyhRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  wyhSp: {
    fontFamily: fonts.medium,
    color: colors.ink,
    fontSize: 13,
  },
  wyhEn: {
    fontFamily: fonts.italic,
    color: colors.inkMuted,
    fontSize: 13,
    flexShrink: 1,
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

const sheetStyles = StyleSheet.create({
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

const tooltipStyles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    backgroundColor: 'rgba(20,12,4,0.55)',
  },
  align: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    paddingTop: 68,
  },
  bubble: {
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    maxWidth: 260,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  text: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ink,
    textAlign: 'center',
    lineHeight: 22,
  },
  hint: {
    fontFamily: fonts.italic,
    color: colors.inkFaint,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 6,
  },
});
