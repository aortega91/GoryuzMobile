import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

import Touchable from '@components/Touchable';
import useHomeTheme from '@hooks/useHomeTheme';
import { AppDispatch, RootState } from '@utilities/store';
import { logError } from '@utilities/crashlytics';
import { usePricing } from '@utilities/pricing';
import { ChevronDownIcon, CloudIcon, CloudRainIcon, LockIcon, SparklesIcon, SunIcon } from '@assets/icons';
import { fetchWeatherForecast } from '@features/schedule/api/weatherApi';
import { loadEvents, loadTrips } from '@features/schedule/scheduleSlice';
import { addDays, capitalize, localeFor, toDateKey } from '@features/schedule/dates';
import { CalendarEvent, DayWeather, Trip, toDayWeather } from '@features/schedule/types';

interface Props {
  /** Whether the plan includes the Agenda (zena: the `autoAssign` permission). */
  agendaAllowed: boolean;
  /** Opens the Agenda (only called when allowed). */
  onOpenAgenda: () => void;
  /** Opens the Agenda with Auto-asignar open. */
  onAutoAssign: () => void;
  /** Locked Agenda: the upgrade modal. */
  onLocked: () => void;
}

const DAYS = 7;
const NO_EVENTS: CalendarEvent[] = [];
const NO_TRIPS: Trip[] = [];

function WeatherGlyph({ type, size }: { type: string | undefined; size: number }) {
  const h = useHomeTheme().home;
  if (type === 'rainy' || type === 'snowy') return <CloudRainIcon size={size} color={h.weatherRain} />;
  if (type === 'cloudy' || type === 'partly-cloudy') return <CloudIcon size={size} color={h.weatherCloud} />;
  return <SunIcon size={size} color={h.weatherSun} />;
}

/**
 * Today at a glance — weather and today's plan — that expands into the week.
 * The weather is for everyone; the plans are the Agenda, so a plan without it
 * sees the week with a lock and the invitation to the plan that includes it.
 */
function TodayCard({ agendaAllowed, onOpenAgenda, onAutoAssign, onLocked }: Props) {
  const { t, i18n } = useTranslation();
  const locale = localeFor(i18n.language);
  const h = useHomeTheme().home;
  // The plan that includes the Agenda, by its backoffice name (never hard-coded).
  const { planName, requiredPlanFor } = usePricing();
  const agendaPlan = planName(requiredPlanFor('autoAssign'));
  const dispatch = useDispatch<AppDispatch>();

  const latitude = useSelector((state: RootState) => state.location?.latitude);
  const longitude = useSelector((state: RootState) => state.location?.longitude);
  const events = useSelector((state: RootState) => state.schedule?.events ?? NO_EVENTS);
  const trips = useSelector((state: RootState) => state.schedule?.trips ?? NO_TRIPS);
  const eventsStatus = useSelector((state: RootState) => state.schedule?.eventsStatus);

  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState(0);
  const [forecast, setForecast] = useState<Record<string, DayWeather>>({});

  // Plans only matter when the Agenda is open; don't ask for them otherwise.
  useEffect(() => {
    if (!agendaAllowed) return;
    if (eventsStatus === 'idle') dispatch(loadEvents());
    dispatch(loadTrips());
  }, [agendaAllowed, dispatch, eventsStatus]);

  const loadWeather = useCallback(async () => {
    if (latitude == null || longitude == null) return;
    try {
      const days = await fetchWeatherForecast(latitude, longitude, DAYS);
      const map: Record<string, DayWeather> = {};
      days.map(toDayWeather).forEach(d => { map[d.date] = d; });
      setForecast(map);
    } catch (err) {
      logError(err, 'TodayCard.loadWeather');
    }
  }, [latitude, longitude]);

  useEffect(() => { loadWeather(); }, [loadWeather]);

  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: DAYS }, (_, i) => {
      const date = addDays(today, i);
      const key = toDateKey(date);
      const trip = trips.find(tr => tr.startDate <= key && key <= tr.endDate);
      const event = events.find(ev => ev.date === key);
      let plan: string | null = null;
      if (trip) plan = trip.name;
      if (event?.outfit) plan = plan ? `${plan} · ${event.outfit.name}` : event.outfit.name;
      return {
        key,
        dow: capitalize(date.toLocaleDateString(locale, { weekday: 'narrow' })),
        num: String(date.getDate()),
        name: capitalize(date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric' })),
        weather: forecast[key],
        plan,
      };
    });
  }, [events, trips, forecast, locale]);

  const today = days[0];
  const sel = days[selected] ?? today;

  const planText = (d: typeof today) => {
    if (!agendaAllowed) {
      return agendaPlan ? t('home.agendaLockedLine', { plan: agendaPlan }) : t('home.agendaLockedLineNoPlan');
    }
    return d.plan ?? t('home.noPlanYet');
  };

  const tempText = (w?: DayWeather) => (w ? `${w.max}°` : '–');

  return (
    <View style={[styles.card, { backgroundColor: h.panelBackground, borderColor: h.panelBorder }]}>
      {!expanded ? (
        <Touchable
          onPress={() => setExpanded(true)}
          borderRadius={14}
          style={styles.collapsed}
          accessibilityLabel={t('home.showWeek')}
        >
          <View style={[styles.todayIcon, { backgroundColor: h.todayIconBackground }]}>
            <WeatherGlyph type={today.weather?.type} size={22} />
            <Text style={[styles.todayTemp, { color: h.panelTitle }]}>{tempText(today.weather)}</Text>
          </View>
          <View style={styles.collapsedBody}>
            <Text style={[styles.title, { color: h.panelTitle }]}>
              {t('home.todayLabel', { day: today.name.toLowerCase() })}
            </Text>
            <Text style={[styles.muted, { color: h.panelMuted }]} numberOfLines={2}>
              {planText(today)}
            </Text>
          </View>
          <View style={styles.weekToggle}>
            <Text style={[styles.toggleText, { color: h.panelMuted }]}>{t('home.week')}</Text>
            <ChevronDownIcon size={16} color={h.panelMuted} />
          </View>
        </Touchable>
      ) : (
        <View style={styles.expanded}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, styles.headerTitle, { color: h.panelTitle }]}>{t('home.thisWeek')}</Text>
            <Touchable
              onPress={agendaAllowed ? onAutoAssign : onLocked}
              borderRadius={16}
              style={[
                styles.pill,
                agendaAllowed
                  ? { backgroundColor: h.primaryChipBackground }
                  : [styles.pillOutline, { backgroundColor: h.panelSoft, borderColor: h.panelBorder }],
              ]}
            >
              {agendaAllowed ? (
                <SparklesIcon size={13} color={h.primaryChipIcon} />
              ) : (
                <LockIcon size={13} color={h.panelMuted} strokeWidth={2.4} />
              )}
              <Text style={[styles.pillText, { color: agendaAllowed ? h.primaryChipText : h.panelMuted }]}>
                {agendaAllowed
                  ? t('home.autoAssign')
                  : agendaPlan
                    ? t('home.agendaInPlan', { plan: agendaPlan })
                    : t('home.quickAgenda')}
              </Text>
            </Touchable>
            <Touchable
              onPress={() => setExpanded(false)}
              borderRadius={16}
              style={[styles.collapseButton, { backgroundColor: h.panelSoft }]}
              accessibilityLabel={t('home.hideWeek')}
            >
              <View style={styles.chevronUp}>
                <ChevronDownIcon size={16} color={h.panelMuted} />
              </View>
            </Touchable>
          </View>

          <View style={styles.week}>
            {days.map((d, i) => {
              const on = i === selected;
              const dotColor = agendaAllowed && d.plan ? (on ? h.selectedDayText : h.planDot) : 'transparent';
              return (
                <Touchable
                  key={d.key}
                  onPress={() => setSelected(i)}
                  borderRadius={12}
                  style={[styles.day, on && { backgroundColor: h.selectedDayBackground }]}
                  accessibilityLabel={d.name}
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.dow, { color: on ? h.selectedDayText : h.panelMuted }]}>{d.dow}</Text>
                  <Text style={[styles.num, { color: on ? h.selectedDayText : h.panelTitle }]}>{d.num}</Text>
                  <WeatherGlyph type={d.weather?.type} size={16} />
                  <Text style={[styles.temp, { color: on ? h.selectedDayText : h.panelTitle }]}>
                    {tempText(d.weather)}
                  </Text>
                  <View style={[styles.dot, { backgroundColor: dotColor }]} />
                </Touchable>
              );
            })}
          </View>

          <Touchable
            onPress={agendaAllowed ? onOpenAgenda : onLocked}
            borderRadius={12}
            style={[styles.planRow, { backgroundColor: h.panelSoft }]}
          >
            <View style={[styles.planDot, { backgroundColor: h.planDot }]} />
            <Text style={[styles.planText, { color: h.panelTitle }]} numberOfLines={2}>
              <Text style={styles.bold}>{sel.name}: </Text>
              {planText(sel)}
            </Text>
            <Text style={[styles.toggleText, { color: h.panelMuted }]}>
              {agendaAllowed ? t('home.change') : t('home.seeHow')}
            </Text>
          </Touchable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  collapsed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  todayIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayTemp: {
    fontSize: 11,
    fontWeight: '700',
  },
  collapsedBody: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  muted: {
    fontSize: 12,
  },
  weekToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  expanded: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    flex: 1,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  pillOutline: {
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  collapseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronUp: {
    transform: [{ rotate: '180deg' }],
  },
  week: {
    flexDirection: 'row',
    gap: 4,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingTop: 7,
    paddingBottom: 6,
    borderRadius: 12,
  },
  dow: {
    fontSize: 11,
  },
  num: {
    fontSize: 15,
    fontWeight: '700',
  },
  temp: {
    fontSize: 11,
    fontWeight: '600',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  planDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  planText: {
    flex: 1,
    fontSize: 13,
  },
  bold: {
    fontWeight: '700',
  },
});

export default TodayCard;
