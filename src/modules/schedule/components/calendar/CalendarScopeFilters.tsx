import { typography } from '../../../theme/typography';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import type { ScheduleCalendar } from '../../../../api/scheduleCalendars';
import { useSystemReduceMotion } from '../../../performance/useSystemReduceMotion';
import type { CalendarScope } from '../../calendarScope';
import { useTheme } from '../../../theme/ThemeContext';
import { CALENDAR_SCOPE_FILTER_HEIGHT } from './viewMode';

const selectedChipEntry = FadeIn.duration(160).reduceMotion(ReduceMotion.System);

type Props = {
  calendars: ScheduleCalendar[];
  value: CalendarScope;
  onChange: (scope: CalendarScope) => void;
};

export default function CalendarScopeFilters({
  calendars, value, onChange,
}: Props) {
  const { colors, mode } = useTheme();
  const dark = mode === 'dark';
  const reduceMotion = useSystemReduceMotion();
  const previousScope = useRef(value);
  const animateSelection = !reduceMotion && value !== previousScope.current;
  useEffect(() => { previousScope.current = value; }, [value]);
  const scroll = useRef<ScrollView>(null);
  const viewport = useRef(0);
  const offset = useRef(0);
  const positions = useRef(new Map<CalendarScope, { x: number; width: number }>());
  const revealSelected = useCallback(() => {
    const layout = positions.current.get(value);
    if (!layout || !viewport.current) return;
    const left = layout.x - 16;
    const right = layout.x + layout.width + 16 - viewport.current;
    const current = offset.current;
    const next = Math.max(0, Math.min(left, Math.max(current, right)));
    if (Math.abs(next - current) > 1) scroll.current?.scrollTo({ x: next, animated: false });
  }, [value]);
  useEffect(revealSelected, [revealSelected]);

  const options: { key: CalendarScope; title: string; color?: string }[] = [
    { key: 'all', title: '전체' },
    { key: 'personal', title: '개인' },
    ...calendars.map(calendar => ({
      key: calendar.id,
      title: calendar.title,
      color: calendar.color,
    })),
  ];
  const background = dark ? colors.surface : '#F2F4F6';
  const selectedBackground = dark ? '#273D5B' : '#E8F0FE';
  const selectedColor = dark ? '#C0DCFF' : '#1758C8';

  return (
    <ScrollView
      ref={scroll}
      testID="calendar-scope-filters"
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={event => {
        viewport.current = event.nativeEvent.layout.width;
        revealSelected();
      }}
      onScroll={event => { offset.current = event.nativeEvent.contentOffset.x; }}
      scrollEventThrottle={32}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {options.map(({ key, title, color }) => {
        const selected = value === key;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`${title} 일정 필터`}
            accessibilityState={{ selected }}
            onLayout={event => {
              positions.current.set(key, event.nativeEvent.layout);
              if (selected) revealSelected();
            }}
            onPress={() => onChange(key)}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <View style={[styles.chip, { backgroundColor: background }]}>
              {selected ? (
                <Animated.View
                  pointerEvents="none"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  entering={animateSelection ? selectedChipEntry : undefined}
                  style={[styles.selectionTint, { backgroundColor: selectedBackground }]}
                />
              ) : null}
              {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
                style={[styles.label, { color: selected ? selectedColor : colors.textSecondary }]}
              >
                {title}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { height: CALENDAR_SCOPE_FILTER_HEIGHT, flexGrow: 0 },
  row: { alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  button: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  pressed: { opacity: 0.64 },
  chip: {
    minHeight: 30,
    maxWidth: 196,
    paddingHorizontal: 12,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  selectionTint: { ...StyleSheet.absoluteFillObject, borderRadius: 15 },
  dot: { width: 7, height: 7, borderRadius: 4, flexShrink: 0 },
  label: { ...typography.smallControl, flexShrink: 1 },
});
