import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import BottomSheet, { BottomSheetHandle } from '@components/BottomSheet';
import Touchable from '@components/Touchable';
import useScheduleTheme from '@hooks/useScheduleTheme';
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  CalendarIcon,
  CloseIcon,
  GemIcon,
  MinusIcon,
  PlusIcon,
  RefreshCwIcon,
  Undo2Icon,
  Wand2Icon,
} from '@assets/icons';
import { logError } from '@utilities/crashlytics';
import { usePricing } from '@utilities/pricing';

import { AutoAssignment, Occasion, ScheduleOutfit } from '../types';
import { capitalize, fromDateKey, localeFor } from '../dates';
import {
  DEFAULT_DAY_COUNT,
  MAX_AUTO_ASSIGN_DAYS,
  MOTIVE_MAX_LENGTH,
  QUICK_DAY_COUNTS,
  classifyAutoAssignError,
  initialStartKey,
  rangeKeys,
  splitEligibleDays,
} from '../autoAssign';
import { proposeAutoAssign } from '../api/autoAssignApi';
import { WeatherIcon } from './WeatherBadge';
import OutfitPreview from './OutfitPreview';
import DatePickerModal from './DatePickerModal';

type DayWeather = { type: string; min: number; max: number } | null;

export interface AutoAssignPick {
  date: string;
  outfit: ScheduleOutfit;
  occasion: Occasion;
}

interface Props {
  /** Wearable outfits only (no beauty designs) */
  outfits: ScheduleOutfit[];
  /** How many looks a day already has */
  eventsOn: (dateKey: string) => number;
  maxPerDay: number;
  /** The Agenda's current day — the first day offered, never before today */
  initialDate: Date;
  todayKey: string;
  /** The weather the Agenda already knows (the destination's on trip days) */
  getWeather: (dateKey: string) => DayWeather;
  onClose: () => void;
  /** Called after every proposal request, charged or refunded — syncs the gems */
  onCharged: () => void;
  /** Schedules the confirmed proposal */
  onApply: (picks: AutoAssignPick[]) => Promise<void>;
  onGoToOutfits: () => void;
}

const SHEET_PADDING = 24;
const SWAP_GAP = 10;

/**
 * Auto-asignar — zena `AutoAssignSheet` (phone width). The AI spreads the
 * saved outfits over the next days, one per day. Nothing is scheduled until
 * the user confirms: first the proposal, with Cambiar / Quitar per day. The
 * charge is per day and happens on the proposal request.
 */
function AutoAssignSheet({
  outfits,
  eventsOn,
  maxPerDay,
  initialDate,
  todayKey,
  getWeather,
  onClose,
  onCharged,
  onApply,
  onGoToOutfits,
}: Props) {
  const { t, i18n } = useTranslation();
  const pricing = usePricing();
  const locale = localeFor(i18n.language);
  const s = useScheduleTheme().schedule;
  const sheetRef = useRef<BottomSheetHandle>(null);
  const swapSheetRef = useRef<BottomSheetHandle>(null);
  const { width: windowWidth } = useWindowDimensions();

  const [startDate, setStartDate] = useState(() => initialStartKey(initialDate, todayKey));
  const [dayCount, setDayCount] = useState(DEFAULT_DAY_COUNT);
  const [motive, setMotive] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isProposing, setIsProposing] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);

  const [proposal, setProposal] = useState<AutoAssignment[] | null>(null);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [swappingDate, setSwappingDate] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const allDays = rangeKeys(startDate, dayCount);
  const endDate = allDays[allDays.length - 1];
  const { eligible: eligibleDays, fullCount } = splitEligibleDays(allDays, eventsOn, maxPerDay);
  const totalCost = pricing.cost('autoAssign') * eligibleDays.length;

  const outfitById = useMemo(() => new Map(outfits.map(o => [o.id, o])), [outfits]);

  const formatDay = (key: string, opts: Intl.DateTimeFormatOptions) =>
    fromDateKey(key).toLocaleDateString(locale, opts);

  const picks: AutoAssignPick[] = (proposal ?? [])
    .filter(a => !skipped.has(a.date) && outfitById.has(a.outfitId))
    .map(a => ({ date: a.date, outfit: outfitById.get(a.outfitId)!, occasion: a.occasion }));

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const handlePropose = async () => {
    if (!eligibleDays.length || isProposing) return;
    setError(null);
    setIsProposing(true);
    try {
      const assignments = await proposeAutoAssign({
        motive: motive.trim() || undefined,
        days: eligibleDays.map(date => {
          const weather = getWeather(date);
          return {
            date,
            weather: weather ? { type: weather.type, min: weather.min, max: weather.max } : null,
          };
        }),
      });
      setProposal(assignments);
      setSkipped(new Set());
    } catch (err) {
      const { kind, message } = classifyAutoAssignError(err);
      if (kind === 'insufficient') {
        // The "Te faltan gemas" modal already opened.
      } else if (kind === 'noOutfits') {
        setError(t('schedule.autoAssignNoOutfits'));
      } else {
        setError(message || t('schedule.autoAssignError'));
      }
    } finally {
      setIsProposing(false);
      // Charged up front and refunded on failure: either way the count moved.
      onCharged();
    }
  };

  const handleApply = async () => {
    if (!picks.length || isApplying) return;
    setIsApplying(true);
    try {
      await onApply(picks);
      sheetRef.current?.close();
    } catch (err) {
      logError(err, 'AutoAssignSheet.apply');
      setIsApplying(false);
    }
  };

  const toggleSkip = (date: string) => {
    setSkipped(prev => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const swap = (date: string, outfitId: string) => {
    setProposal(prev =>
      (prev ?? []).map(a =>
        a.date === date
          ? { ...a, outfitId, reason: t('schedule.autoAssignChosenByYou'), filled: false }
          : a,
      ),
    );
  };

  // ─── Pieces ───────────────────────────────────────────────────────────────

  const renderTitle = (title: string, description?: string) => (
    <>
      <View style={styles.titleRow}>
        <View style={[styles.titleIcon, { backgroundColor: s.choiceTitleIconBackground }]}>
          <Wand2Icon size={20} color={s.choiceTitleIcon} />
        </View>
        <Text style={[styles.title, { color: s.modalTitle }]}>{title}</Text>
      </View>
      {!!description && (
        <Text style={[styles.description, { color: s.modalSubtitle }]}>{description}</Text>
      )}
    </>
  );

  // No outfits: nothing to spread.
  const renderEmpty = () => (
    <>
      {renderTitle(t('schedule.autoAssign'))}
      <View style={styles.empty}>
        <Text style={[styles.emptyText, { color: s.modalSubtitle }]}>
          {t('schedule.autoAssignNoOutfits')}
        </Text>
        <Touchable
          testID="autoAssign.goToOutfits"
          onPress={() => sheetRef.current?.close(onGoToOutfits)}
          borderRadius={12}
          style={[styles.emptyBtn, { backgroundColor: s.buttonPrimary }]}
        >
          <Text style={[styles.btnText, { color: s.buttonPrimaryText }]}>
            {t('schedule.autoAssignGoToOutfits')}
          </Text>
        </Touchable>
      </View>
    </>
  );

  // Step 1: which days and for what.
  const renderForm = () => {
    const disabledStyle = isProposing && styles.disabled;
    return (
      <>
        {renderTitle(t('schedule.autoAssign'), t('schedule.autoAssignIntro'))}
        <ScrollView
          style={styles.shrink}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.formBody}
        >
          <View style={styles.field}>
            <Text style={[styles.label, { color: s.inputLabel }]}>
              {t('schedule.autoAssignStart')}
            </Text>
            <Touchable
              testID="autoAssign.startDate"
              onPress={() => setDatePickerVisible(true)}
              disabled={isProposing}
              borderRadius={16}
              style={[
                styles.dateBtn,
                { backgroundColor: s.inputBackground, borderColor: s.inputBorder },
                disabledStyle,
              ]}
            >
              <CalendarIcon size={18} color={s.inputHint} />
              <Text style={[styles.dateBtnText, { color: s.inputText }]} numberOfLines={1}>
                {capitalize(formatDay(startDate, { weekday: 'long', day: 'numeric', month: 'long' }))}
              </Text>
            </Touchable>
          </View>

          <View style={styles.field}>
            <View style={styles.daysHeader}>
              <Text style={[styles.label, { color: s.inputLabel }]}>
                {t('schedule.autoAssignDays')}
              </Text>
              <View style={[styles.availablePill, { backgroundColor: s.availablePillBackground }]}>
                <Text testID="autoAssign.available" style={[styles.availablePillText, { color: s.availablePillText }]}>
                  {t('schedule.autoAssignAvailable', { count: outfits.length })}
                </Text>
              </View>
            </View>
            {/* A stepper instead of a number field, like zena: the keyboard
                covered half the sheet to type a 3. */}
            <View style={styles.daysRow}>
              <View style={[styles.stepper, { borderColor: s.inputBorder }, disabledStyle]}>
                <Touchable
                  testID="autoAssign.minus"
                  onPress={() => setDayCount(n => Math.max(1, n - 1))}
                  disabled={isProposing || dayCount <= 1}
                  accessibilityLabel="-1"
                  style={[styles.stepBtn, dayCount <= 1 && styles.stepDisabled]}
                >
                  <MinusIcon size={16} color={s.mutedButtonText} />
                </Touchable>
                <Text testID="autoAssign.dayCount" style={[styles.stepValue, { color: s.inputText }]}>
                  {dayCount}
                </Text>
                <Touchable
                  testID="autoAssign.plus"
                  onPress={() => setDayCount(n => Math.min(MAX_AUTO_ASSIGN_DAYS, n + 1))}
                  disabled={isProposing || dayCount >= MAX_AUTO_ASSIGN_DAYS}
                  accessibilityLabel="+1"
                  style={[styles.stepBtn, dayCount >= MAX_AUTO_ASSIGN_DAYS && styles.stepDisabled]}
                >
                  <PlusIcon size={16} color={s.mutedButtonText} />
                </Touchable>
              </View>
              <View style={styles.quickChips}>
                {QUICK_DAY_COUNTS.map(n => {
                  const active = dayCount === n;
                  return (
                    <Touchable
                      key={n}
                      testID={`autoAssign.quick.${n}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => setDayCount(n)}
                      disabled={isProposing}
                      borderRadius={20}
                      style={[
                        styles.quickChip,
                        active
                          ? { backgroundColor: s.buttonPrimary, borderColor: s.buttonPrimary }
                          : { backgroundColor: s.inputBackground, borderColor: s.inputBorder },
                        disabledStyle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.quickChipText,
                          { color: active ? s.buttonPrimaryText : s.mutedButtonText },
                        ]}
                      >
                        {n === 7 ? t('schedule.autoAssignWeek') : n}
                      </Text>
                    </Touchable>
                  );
                })}
              </View>
            </View>
            <Text testID="autoAssign.range" style={[styles.hint, { color: s.inputHint }]}>
              {t('schedule.autoAssignRange', {
                from: formatDay(startDate, { weekday: 'short', day: 'numeric', month: 'short' }),
                to: formatDay(endDate, { weekday: 'short', day: 'numeric', month: 'short' }),
              })}
              {fullCount > 0 && ` · ${t('schedule.autoAssignSkippedFull', { count: fullCount })}`}
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: s.inputLabel }]}>
              {t('schedule.autoAssignMotive')}
            </Text>
            <TextInput
              testID="autoAssign.motive"
              value={motive}
              onChangeText={setMotive}
              editable={!isProposing}
              multiline
              maxLength={MOTIVE_MAX_LENGTH}
              placeholder={t('schedule.autoAssignMotivePlaceholder')}
              placeholderTextColor={s.inputPlaceholder}
              textAlignVertical="top"
              style={[
                styles.textarea,
                { backgroundColor: s.inputBackground, borderColor: s.inputBorder, color: s.inputText },
                disabledStyle,
              ]}
            />
          </View>

          {!!error && (
            <View style={[styles.errorBox, { backgroundColor: s.buttonDanger }]}>
              <Text testID="autoAssign.error" style={[styles.errorText, { color: s.buttonDangerText }]}>{error}</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Touchable
            testID="autoAssign.propose"
            onPress={handlePropose}
            disabled={!eligibleDays.length || isProposing}
            borderRadius={16}
            style={[
              styles.primaryBtn,
              { backgroundColor: s.buttonPrimary },
              (!eligibleDays.length || isProposing) && styles.disabled,
            ]}
          >
            {isProposing ? (
              <>
                <ActivityIndicator size="small" color={s.buttonPrimaryText} />
                <Text style={[styles.btnText, { color: s.buttonPrimaryText }]}>
                  {t('schedule.autoAssignProposing')}
                </Text>
              </>
            ) : (
              <>
                <Wand2Icon size={18} color={s.buttonPrimaryText} />
                <Text style={[styles.btnText, { color: s.buttonPrimaryText }]}>
                  {t('schedule.autoAssignPropose')} ·
                </Text>
                <GemIcon size={14} color={s.buttonPrimaryText} />
                <Text style={[styles.btnText, { color: s.buttonPrimaryText }]}>{totalCost}</Text>
              </>
            )}
          </Touchable>
          <Text style={[styles.footerNote, { color: s.inputHint }]}>
            {t('schedule.autoAssignOnlyProposes')}
          </Text>
        </View>
      </>
    );
  };

  const renderProposalDay = (assignment: AutoAssignment) => {
    const outfit = outfitById.get(assignment.outfitId);
    const weather = getWeather(assignment.date);
    const isSkipped = skipped.has(assignment.date);
    const existing = eventsOn(assignment.date);
    const meta = [
      assignment.filled ? t('schedule.autoAssignFilled') : null,
      existing > 0 ? t('schedule.autoAssignAlreadyHas', { count: existing }) : null,
    ].filter(Boolean).join(' · ');

    return (
      <View
        key={assignment.date}
        testID={`autoAssign.day.${assignment.date}`}
        style={[
          styles.dayCard,
          isSkipped
            ? [styles.dayCardSkipped, { borderColor: s.dayEmptyBorder }]
            : { backgroundColor: s.dayTileBackground, borderColor: s.dayTileBorder },
        ]}
      >
        {/* Day and weather */}
        <View style={styles.dayCol}>
          <Text style={[styles.dayWeekday, { color: s.inputHint }]}>
            {formatDay(assignment.date, { weekday: 'short' }).replace('.', '')}
          </Text>
          <Text style={[styles.dayNumber, { color: s.modalTitle }]}>
            {fromDateKey(assignment.date).getDate()}
          </Text>
          {weather && (
            <View style={styles.dayWeather}>
              <WeatherIcon type={weather.type} size={14} />
              <Text style={[styles.dayTemp, { color: s.weatherTemp }]}>{weather.max}°</Text>
            </View>
          )}
        </View>

        {/* Proposed outfit */}
        {outfit && (
          <OutfitPreview
            outfit={outfit}
            style={[styles.dayPreview, { borderColor: s.dayTileBorder }]}
            placeholderSize={18}
          />
        )}
        <View style={styles.dayInfo}>
          <Text style={[styles.dayName, { color: s.dayTileName }]} numberOfLines={1}>
            {outfit?.name}
          </Text>
          <Text style={[styles.dayReason, { color: s.dayTileMeta }]} numberOfLines={2}>
            {assignment.reason}
          </Text>
          {!!meta && (
            <Text style={[styles.dayMeta, { color: s.inputHint }]}>{meta}</Text>
          )}
          <View style={styles.dayActions}>
            {!isSkipped && (
              <Touchable
                testID={`autoAssign.change.${assignment.date}`}
                onPress={() => setSwappingDate(assignment.date)}
                disabled={isApplying}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[styles.dayAction, isApplying && styles.disabled]}
              >
                <RefreshCwIcon size={12} color={s.linkText} />
                <Text style={[styles.dayActionText, { color: s.linkText }]}>
                  {t('schedule.autoAssignChange')}
                </Text>
              </Touchable>
            )}
            <Touchable
              testID={`autoAssign.skip.${assignment.date}`}
              accessibilityState={{ selected: isSkipped }}
              onPress={() => toggleSkip(assignment.date)}
              disabled={isApplying}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[styles.dayAction, isApplying && styles.disabled]}
            >
              {isSkipped ? (
                <Undo2Icon size={12} color={s.mutedButtonText} />
              ) : (
                <CloseIcon size={12} color={s.mutedButtonText} />
              )}
              <Text style={[styles.dayActionText, { color: s.mutedButtonText }]}>
                {isSkipped ? t('schedule.autoAssignRestore') : t('schedule.autoAssignSkip')}
              </Text>
            </Touchable>
          </View>
        </View>
      </View>
    );
  };

  // Step 2: review the proposal.
  const renderReview = (assignments: AutoAssignment[]) => (
    <>
      {renderTitle(t('schedule.autoAssignReviewTitle'), t('schedule.autoAssignReviewHint'))}
      <ScrollView
        style={styles.shrink}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.reviewList}
      >
        {assignments.map(renderProposalDay)}
      </ScrollView>
      <View style={[styles.footer, styles.reviewFooter]}>
        <Touchable
          // zena: going back discards the proposal (it was already charged).
          testID="autoAssign.back"
          onPress={() => setProposal(null)}
          disabled={isApplying}
          borderRadius={12}
          style={[
            styles.backBtn,
            { backgroundColor: s.mutedButtonBackground },
            isApplying && styles.disabled,
          ]}
        >
          <ArrowLeftIcon size={16} color={s.mutedButtonText} />
          <Text style={[styles.btnTextSmall, { color: s.mutedButtonText }]}>
            {t('schedule.autoAssignBack')}
          </Text>
        </Touchable>
        <Touchable
          testID="autoAssign.confirm"
          onPress={handleApply}
          disabled={!picks.length || isApplying}
          borderRadius={12}
          style={[
            styles.confirmBtn,
            { backgroundColor: s.buttonPrimary },
            (!picks.length || isApplying) && styles.disabled,
          ]}
        >
          {isApplying ? (
            <ActivityIndicator size="small" color={s.buttonPrimaryText} />
          ) : (
            <CalendarCheckIcon size={16} color={s.buttonPrimaryText} />
          )}
          <Text style={[styles.btnTextSmall, { color: s.buttonPrimaryText }]}>
            {t('schedule.autoAssignConfirm', { count: picks.length })}
          </Text>
        </Touchable>
      </View>
    </>
  );

  let body: React.ReactNode;
  if (outfits.length === 0) body = renderEmpty();
  else if (proposal) body = renderReview(proposal);
  else body = renderForm();

  // 3-column 3:4 grid, like zena's `grid-cols-3 gap-2.5`.
  const swapTileWidth = (windowWidth - SHEET_PADDING * 2 - SWAP_GAP * 2) / 3;
  const currentSwapId = swappingDate
    ? proposal?.find(a => a.date === swappingDate)?.outfitId
    : undefined;

  return (
    <>
      <BottomSheet
        ref={sheetRef}
        onClose={onClose}
        backgroundColor={s.modalBackground}
        maxHeightRatio={0.92}
      >
        <View style={styles.content}>{body}</View>
      </BottomSheet>

      {/* Step 2b: pick another outfit for a day — on top of the proposal, so
          dismissing it goes back to the proposal, as zena's does. */}
      {swappingDate !== null && (
        <BottomSheet
          ref={swapSheetRef}
          onClose={() => setSwappingDate(null)}
          backgroundColor={s.modalBackground}
        >
          <View style={styles.content}>
            <View style={styles.titleRow}>
              <View style={[styles.titleIcon, { backgroundColor: s.choiceTitleIconBackground }]}>
                <RefreshCwIcon size={20} color={s.choiceTitleIcon} />
              </View>
              <Text style={[styles.title, { color: s.modalTitle }]}>
                {t('schedule.autoAssignPickTitle', {
                  date: formatDay(swappingDate, { weekday: 'long', day: 'numeric' }),
                })}
              </Text>
            </View>
            <ScrollView
              style={styles.shrink}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.swapGrid}
            >
              {outfits.map(outfit => {
                const isCurrent = outfit.id === currentSwapId;
                return (
                  <Touchable
                    key={outfit.id}
                    testID="autoAssign.swapOption"
                    accessibilityState={{ selected: isCurrent }}
                    onPress={() => {
                      const date = swappingDate;
                      swapSheetRef.current?.close(() => swap(date, outfit.id));
                    }}
                    borderRadius={12}
                    style={[
                      styles.swapTile,
                      {
                        width: swapTileWidth,
                        borderColor: isCurrent ? s.buttonPrimary : s.outfitCardBorder,
                      },
                    ]}
                  >
                    <OutfitPreview outfit={outfit} style={styles.swapPreview} />
                    <Text style={[styles.swapName, { color: s.outfitCardName }]} numberOfLines={1}>
                      {outfit.name}
                    </Text>
                  </Touchable>
                );
              })}
            </ScrollView>
          </View>
        </BottomSheet>
      )}

      <DatePickerModal
        visible={datePickerVisible}
        value={startDate}
        minDate={todayKey}
        onChange={setStartDate}
        onClose={() => setDatePickerVisible(false)}
        title={t('schedule.autoAssignStart')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SHEET_PADDING, paddingTop: 4, paddingBottom: 12, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  disabled: { opacity: 0.6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  titleIcon: { padding: 8, borderRadius: 12 },
  title: { fontSize: 20, fontWeight: '700', flex: 1 },
  description: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  // Empty state
  empty: { alignItems: 'center', paddingVertical: 24 },
  emptyText: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  emptyBtn: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  // Form — zena `space-y-5`
  formBody: { gap: 20, paddingBottom: 4 },
  field: { gap: 6 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  hint: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dateBtnText: { fontSize: 14, flexShrink: 1 },
  daysHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  availablePill: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  availablePillText: { fontSize: 12, fontWeight: '600' },
  daysRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  stepBtn: { padding: 12 },
  stepDisabled: { opacity: 0.3 },
  stepValue: { width: 40, textAlign: 'center', fontSize: 16, fontWeight: '700' },
  quickChips: { flexDirection: 'row', gap: 6, flexShrink: 1 },
  quickChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  quickChipText: { fontSize: 12, fontWeight: '700' },
  textarea: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    minHeight: 84,
    fontSize: 14,
  },
  errorBox: { borderRadius: 12, padding: 12 },
  errorText: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  // Footer
  footer: { paddingTop: 16 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 16,
  },
  btnText: { fontSize: 14, fontWeight: '700' },
  btnTextSmall: { fontSize: 14, fontWeight: '700' },
  footerNote: { fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 8 },
  // Review — zena `space-y-2.5`
  reviewList: { gap: 10, paddingBottom: 4 },
  dayCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
  },
  dayCardSkipped: { opacity: 0.5, borderStyle: 'dashed' },
  dayCol: { width: 48, alignItems: 'center', justifyContent: 'center' },
  dayWeekday: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  dayNumber: { fontSize: 20, lineHeight: 22, fontWeight: '800' },
  dayWeather: { alignItems: 'center', marginTop: 4 },
  dayTemp: { fontSize: 10 },
  dayPreview: { width: 64, height: 80, borderRadius: 8, borderWidth: 1 },
  dayInfo: { flex: 1, minWidth: 0 },
  dayName: { fontSize: 14, fontWeight: '700' },
  dayReason: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  dayMeta: { fontSize: 10, marginTop: 2 },
  dayActions: { flexDirection: 'row', gap: 12, marginTop: 'auto', paddingTop: 6 },
  dayAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dayActionText: { fontSize: 12, fontWeight: '700' },
  reviewFooter: { flexDirection: 'row', gap: 8 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  // Swap grid
  swapGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SWAP_GAP, paddingTop: 8, paddingBottom: 16 },
  swapTile: { borderRadius: 12, borderWidth: 2, overflow: 'hidden' },
  swapPreview: { width: '100%', aspectRatio: 3 / 4 },
  swapName: { fontSize: 11, fontWeight: '600', paddingHorizontal: 6, paddingVertical: 4 },
});

export default AutoAssignSheet;
