import { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BrandedLoader from '../../../../ui/BrandedLoader';
import { useTheme } from '../../../theme/ThemeContext';
import { getSelectedDayAgendaItems } from '../../agendaLayout';
import type { ScheduleItem } from '../../types';
import ScheduleAgendaCard from '../list/ScheduleAgendaCard';
import { getFloatingActionBarClearance } from '../shared/floatingActionBarLayout';
import type { ScheduleDayDisplayProps } from './useScheduleDayDisplayController';

type Props = Pick<ScheduleDayDisplayProps,
  'items' | 'selectedDay' | 'bottomInset' | 'loading' | 'onPressRetry' |
  'onOpenSchedule' | 'getScheduleSwipeActions' | 'onRequestScheduleActions' |
  'returnHighlight'
> & {
  error: string | null;
  attachScrollView: (node: ScrollView | null) => void;
};

export default function ScheduleDailyAgenda({
  items,
  selectedDay,
  bottomInset,
  loading,
  error,
  onPressRetry,
  onOpenSchedule,
  getScheduleSwipeActions,
  onRequestScheduleActions,
  returnHighlight,
  attachScrollView,
}: Props) {
  const { colors } = useTheme();
  const { allDay, timed } = useMemo(() => {
    const dayItems = getSelectedDayAgendaItems(items, selectedDay);
    return {
      allDay: dayItems.filter(item => item.allDay),
      timed: dayItems.filter(item => !item.allDay),
    };
  }, [items, selectedDay]);

  function renderSchedule(item: ScheduleItem, index: number) {
    return (
      <ScheduleAgendaCard
        key={item.id}
        item={item}
        daily
        hideAllDayTime={item.allDay && index > 0}
        showMultiDaySummary
        onPress={restoreFocus => onOpenSchedule(item.id, restoreFocus)}
        onLongPress={onRequestScheduleActions ? () => onRequestScheduleActions(item) : undefined}
        swipeActions={getScheduleSwipeActions?.(item)}
        returnHighlightOpacity={returnHighlight?.id === item.id ? returnHighlight.opacity : undefined}
      />
    );
  }

  const hasItems = allDay.length > 0 || timed.length > 0;
  return (
    <ScrollView
      ref={attachScrollView}
      testID="daily-agenda"
      style={[styles.scroll, { marginBottom: getFloatingActionBarClearance(bottomInset) }]}
      contentContainerStyle={styles.content}
    >
      {loading && !hasItems ? (
        <View style={styles.state} accessibilityLiveRegion="polite">
          <BrandedLoader size="inline" variant="schedule" accessibilityLabel="일정을 불러오는 중이에요" />
        </View>
      ) : error ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${error}. 다시 시도`}
          onPress={onPressRetry}
          style={({ pressed }) => [styles.state, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons accessible={false} name="refresh-outline" size={18} color={colors.textSecondary} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>{error}</Text>
        </Pressable>
      ) : !hasItems ? (
        <View style={styles.state}>
          <Text testID="day-timeline-empty-notice" style={[styles.stateText, { color: colors.textSecondary }]}>
            일정이 없어요
          </Text>
        </View>
      ) : null}
      {allDay.length > 0 ? <View style={styles.group}>{allDay.map(renderSchedule)}</View> : null}
      {allDay.length > 0 && timed.length > 0 ? (
        <View style={[styles.separator, { backgroundColor: colors.border }]} />
      ) : null}
      {timed.length > 0 ? <View style={styles.group}>{timed.map(renderSchedule)}</View> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 12 },
  group: { gap: 8 },
  separator: { height: StyleSheet.hairlineWidth },
  state: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stateText: { flexShrink: 1, fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
