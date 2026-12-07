import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { TextInput, View } from "react-native";
import { Calendar, type DateData } from "react-native-calendars";
import Reanimated, {
    type SharedValue,
    Easing,
    ReduceMotion,
    cancelAnimation,
    useAnimatedProps,
    useAnimatedReaction,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";

import type { CalendarDayMetadata } from "../../calendarMetadata";
import type { DetailMonthSwipeDirection } from "../../calendarMotion";
import { CALENDAR_TRANSITION_DURATION_MS } from "../../calendarMotionBudget";
import {
    CALENDAR_CONTENT_BOTTOM_PADDING,
    CALENDAR_HEADER_SPACING,
    DETAIL_MONTH_GRID_HORIZONTAL_PADDING,
    WEEKDAY_HEADER_HEIGHT,
    getCalendarMonthOrdinal,
    getDetailMonthPagerVerticalOffset,
    getMonthWeekCount,
    toDateString,
    type CalendarMarkedEvent,
} from "./scheduleCalendarModel";
import { CALENDAR_DAY_HEIGHTS } from "./viewMode";
import { createScheduleCalendarStyles } from "./ScheduleCalendar.styles";

const DetailMonthAnimatedTextInput =
    Reanimated.createAnimatedComponent(TextInput);

export const DETAIL_MONTH_GRID_COLUMN_COUNT = 7;
export const DETAIL_MONTH_GRID_ROW_COUNT = 6;
export const DETAIL_MONTH_GRID_CELL_COUNT =
    DETAIL_MONTH_GRID_COLUMN_COUNT * DETAIL_MONTH_GRID_ROW_COUNT;
export const DETAIL_MONTH_EVENT_MARKER_LIMIT = 3;
export const DETAIL_MONTH_PAGE_MODEL_CACHE_LIMIT = 128;

export type DetailMonthPageModel = {
    monthKey: string;
    monthOrdinal: number;
    leadingDayCount: number;
    weekCount: number;
    dates: DateData[];
};

export type DetailMonthPagerGridProps = {
    day: string;
    selectedDay?: string;
    firstDay: 0 | 1;
    markedDates: React.ComponentProps<typeof Calendar>["markedDates"];
    calendarDaysByDate: Readonly<Record<string, CalendarDayMetadata>>;
    detailCellHeight?: number;
    todayDateString: string;
    textPrimary: string;
    textSecondary: string;
    colorMode: "dark" | "light";
    calendarBackground: string;
    monthAgendaFocus?: SharedValue<number>;
    monthAgendaExpanded?: boolean;
    onPress: (day: DateData) => void;
    onShift: (direction: DetailMonthSwipeDirection) => void;
};

export type DetailMonthCellGeometry = {
    circleSize: number;
    circleTop: number;
    dayFontSize: number;
    dayLineHeight: number;
    holidayFontSize: number;
    holidayLineHeight: number;
};

export const detailMonthPageModelCache = new Map<string, DetailMonthPageModel>();

/** 상세 월 격자에 필요한 42개 날짜와 주 수를 생성한다. 최근 월 결과는 제한된 캐시에 보관해 빠른 스와이프 중 재계산을 줄인다. */
export function getDetailMonthPageModel(
    day: string,
    firstDay: 0 | 1
): DetailMonthPageModel {
    const monthKey = day.slice(0, 7);
    const cacheKey = `${firstDay}:${monthKey}`;
    const cached = detailMonthPageModelCache.get(cacheKey);
    if (cached) {
        detailMonthPageModelCache.delete(cacheKey);
        detailMonthPageModelCache.set(cacheKey, cached);
        return cached;
    }

    const [year, month] = monthKey.split("-").map(Number);
    const monthIndex = month - 1;
    const leadingDayCount = (
        new Date(year, monthIndex, 1).getDay() - firstDay + 7
    ) % 7;
    const firstVisibleDay = new Date(year, monthIndex, 1 - leadingDayCount);
    const dates = Array.from(
        { length: DETAIL_MONTH_GRID_CELL_COUNT },
        (_, index): DateData => {
            const date = new Date(firstVisibleDay);
            date.setDate(firstVisibleDay.getDate() + index);
            const dateYear = date.getFullYear();
            const dateMonth = date.getMonth() + 1;
            const dateOfMonth = date.getDate();
            return {
                year: dateYear,
                month: dateMonth,
                day: dateOfMonth,
                dateString: toDateString(
                    dateYear,
                    dateMonth,
                    dateOfMonth
                ),
                timestamp: date.getTime(),
            };
        }
    );
    const model = {
        monthKey,
        monthOrdinal: getCalendarMonthOrdinal(monthKey),
        leadingDayCount,
        weekCount: getMonthWeekCount(monthKey, firstDay),
        dates,
    };
    if (detailMonthPageModelCache.size >= DETAIL_MONTH_PAGE_MODEL_CACHE_LIMIT) {
        const oldestKey = detailMonthPageModelCache.keys().next().value;
        if (oldestKey !== undefined) {
            detailMonthPageModelCache.delete(oldestKey);
        }
    }
    detailMonthPageModelCache.set(cacheKey, model);
    return model;
}

/** 선택한 일자를 대상 월의 마지막 날짜 범위에 맞춰 보정한 숫자 키를 UI 스레드에서 계산한다. */
export function resolveDetailMonthSelectionKeyOnUI(
    selectedKey: number,
    monthOrdinal: number
): number {
    "worklet";

    const selectedDate = selectedKey % 100;
    if (selectedDate < 1) return 0;
    const targetYear = Math.floor(monthOrdinal / 12);
    const targetMonth = monthOrdinal - targetYear * 12 + 1;
    const isLeapYear = targetYear % 4 === 0
        && (targetYear % 100 !== 0 || targetYear % 400 === 0);
    const lastDate = targetMonth === 2
        ? isLeapYear ? 29 : 28
        : targetMonth === 4
            || targetMonth === 6
            || targetMonth === 9
            || targetMonth === 11
            ? 30
            : 31;
    return targetYear * 10_000
        + targetMonth * 100
        + Math.min(selectedDate, lastDate);
}

/** 가변 셀 높이에 맞춰 선택 원, 날짜 숫자와 공휴일 라벨의 크기를 연속적으로 보간한다. */
export function getDetailMonthCellGeometry(
    detailCellHeight: number
): DetailMonthCellGeometry {
    "worklet";

    const height = Math.max(
        32,
        Math.min(CALENDAR_DAY_HEIGHTS.detail, detailCellHeight)
    );
    const progress = Math.max(
        0,
        Math.min(
            1,
            (height - 32) / (CALENDAR_DAY_HEIGHTS.detail - 32)
        )
    );
    return {
        circleSize: 16 + 14 * progress,
        circleTop: 1 + 3 * progress,
        dayFontSize: 10 + 5 * progress,
        dayLineHeight: 11 + 7 * progress,
        holidayFontSize: 5.5 + 3 * progress,
        holidayLineHeight: 6 + 4 * progress,
    };
}

/** 일정의 이동 수단을 날짜 셀에 표시할 아이콘 이름으로 변환한다. */
export function getDetailMonthTravelIconName(
    mode: CalendarMarkedEvent["travelMode"]
): keyof typeof Ionicons.glyphMap {
    if (mode === "TRANSIT") return "bus-outline";
    if (mode === "CAR") return "car-outline";
    if (mode === "WALK") return "walk-outline";
    if (mode === "BIKE") return "bicycle-outline";
    return "navigate-outline";
}

export type DetailMonthPagerSelectionPosition = -1 | 0 | 1;

export type DetailMonthPagerSelectionLayerProps = {
    children: React.ReactNode;
    pageWidth: number;
    firstDay: 0 | 1;
    todayKey: number;
    animatedSelectedDayKey: SharedValue<number>;
    visualMonthOrdinal: SharedValue<number>;
    windowStartOrdinal: SharedValue<number>;
    slotPageHeights: SharedValue<number[]>;
    slotDayHeights: SharedValue<number[]>;
    axis: SharedValue<0 | 1 | 2>;
    monthAgendaFocus?: SharedValue<number>;
    selectedDayBackground: string;
    selectedDayText: string;
    selectedDayKey: number;
    reduceMotionEnabled: boolean;
    initialSelectedDayKey: number;
    initialVisualMonthOrdinal: number;
};

export type DetailMonthPagerSelectionGlyphOptions = Pick<
    DetailMonthPagerSelectionLayerProps,
    | "pageWidth"
    | "firstDay"
    | "todayKey"
    | "animatedSelectedDayKey"
    | "visualMonthOrdinal"
    | "windowStartOrdinal"
    | "slotPageHeights"
    | "slotDayHeights"
    | "axis"
    | "monthAgendaFocus"
> & {
    position: DetailMonthPagerSelectionPosition;
    glide?: DetailMonthSelectionGlide;
};

type DetailMonthSelectionGlide = {
    cell: SharedValue<DetailMonthSelectionCell>;
    active: SharedValue<boolean>;
};

type DetailMonthSelectionCell = { row: number; column: number };

export const DETAIL_MONTH_GREGORIAN_OFFSETS = [
    0,
    3,
    2,
    5,
    0,
    3,
    5,
    1,
    4,
    6,
    2,
    4,
] as const;

/** 대상 월 첫날 앞에 필요한 빈 셀 수를 UI 스레드에서 계산한다. */
export function getDetailMonthLeadingDayCountOnUI(
    monthOrdinal: number,
    firstDay: 0 | 1
): number {
    "worklet";

    const year = Math.floor(monthOrdinal / 12);
    const month = monthOrdinal - year * 12 + 1;
    const weekdayYear = month < 3 ? year - 1 : year;
    const weekday = (
        weekdayYear
        + Math.floor(weekdayYear / 4)
        - Math.floor(weekdayYear / 100)
        + Math.floor(weekdayYear / 400)
        + DETAIL_MONTH_GREGORIAN_OFFSETS[month - 1]
        + 1
    ) % 7;
    return (weekday - firstDay + 7) % 7;
}

export function getAgendaWeekFocusOffset(row: number, cellHeight: number): number {
    "worklet";

    return Math.max(0, row) * cellHeight;
}

export function getDetailMonthGlideCells(
    previousKey: number,
    nextKey: number,
    monthOrdinal: number,
    firstDay: 0 | 1
) {
    "worklet";

    const previousDate = previousKey % 100;
    const nextDate = nextKey % 100;
    const targetYear = Math.floor(monthOrdinal / 12);
    const targetMonthKey = targetYear * 100 + monthOrdinal % 12 + 1;
    if (previousDate === nextDate || previousDate < 1 || nextDate < 1
        || Math.floor(previousKey / 100) !== targetMonthKey
        || Math.floor(nextKey / 100) !== targetMonthKey) return null;

    const leading = getDetailMonthLeadingDayCountOnUI(monthOrdinal, firstDay);
    const from = leading + previousDate - 1;
    const to = leading + nextDate - 1;
    return {
        from: { row: Math.floor(from / DETAIL_MONTH_GRID_COLUMN_COUNT), column: from % DETAIL_MONTH_GRID_COLUMN_COUNT },
        to: { row: Math.floor(to / DETAIL_MONTH_GRID_COLUMN_COUNT), column: to % DETAIL_MONTH_GRID_COLUMN_COUNT },
    };
}

function getDetailMonthSelectionCellWidth(pageWidth: number): number {
    "worklet";

    return Math.max(1, pageWidth - DETAIL_MONTH_GRID_HORIZONTAL_PADDING * 2)
        / DETAIL_MONTH_GRID_COLUMN_COUNT;
}

/** 월 이동 중 선택 표시가 현재·이전·다음 페이지를 자연스럽게 따라가도록 위치와 텍스트 애니메이션을 만든다. */
export function useDetailMonthPagerSelectionGlyph({
    position,
    pageWidth,
    firstDay,
    todayKey,
    animatedSelectedDayKey,
    visualMonthOrdinal,
    windowStartOrdinal,
    slotPageHeights,
    slotDayHeights,
    axis,
    monthAgendaFocus,
    glide,
}: DetailMonthPagerSelectionGlyphOptions) {
    const animatedContainerStyle = useAnimatedStyle(() => {
        const targetOrdinal = visualMonthOrdinal.value + position;
        const slotId = targetOrdinal - windowStartOrdinal.value;
        const pageHeights = slotPageHeights.value;
        const dayHeights = slotDayHeights.value;
        const isInWindow = slotId >= 0
            && slotId < pageHeights.length
            && slotId < dayHeights.length;
        const selectedKey = resolveDetailMonthSelectionKeyOnUI(
            animatedSelectedDayKey.value,
            targetOrdinal
        );
        const selectedDate = selectedKey % 100;
        const leadingDayCount = getDetailMonthLeadingDayCountOnUI(
            targetOrdinal,
            firstDay
        );
        const cellIndex = leadingDayCount + selectedDate - 1;
        const column = cellIndex % DETAIL_MONTH_GRID_COLUMN_COUNT;
        const row = Math.floor(cellIndex / DETAIL_MONTH_GRID_COLUMN_COUNT);
        const cellHeight = Math.max(
            32,
            isInWindow
                ? dayHeights[slotId]
                : CALENDAR_DAY_HEIGHTS.detail
        );
        const geometry = getDetailMonthCellGeometry(cellHeight);
        const cellWidth = getDetailMonthSelectionCellWidth(pageWidth);
        const isGliding = glide?.active.value === true;
        const displayedCell = isGliding && glide ? glide.cell.value : { column, row };
        const isVertical = axis.value === 2;
        const pageTranslateX = isVertical ? 0 : position * pageWidth;
        const pageTranslateY = isVertical
            ? getDetailMonthPagerVerticalOffset(
                targetOrdinal,
                visualMonthOrdinal.value,
                windowStartOrdinal.value,
                pageHeights
            )
            : 0;
        const focusOffset = Math.floor(selectedKey / 100) === Math.floor(animatedSelectedDayKey.value / 100)
            ? getAgendaWeekFocusOffset(row, cellHeight) * (monthAgendaFocus?.value ?? 0)
            : 0;
        return {
            opacity: isInWindow
                && selectedKey > 0
                && (selectedKey !== todayKey || isGliding)
                ? 1
                : 0,
            width: geometry.circleSize,
            height: geometry.circleSize,
            borderRadius: geometry.circleSize / 2,
            transform: [
                {
                    translateX:
                        pageTranslateX
                        + DETAIL_MONTH_GRID_HORIZONTAL_PADDING
                        + displayedCell.column * cellWidth
                        + (cellWidth - geometry.circleSize) / 2,
                },
                {
                    translateY:
                        pageTranslateY
                        + displayedCell.row * cellHeight
                        + geometry.circleTop
                        - focusOffset,
                },
            ],
        };
    }, [firstDay, pageWidth, position, todayKey]);
    const animatedDayStyle = useAnimatedStyle(() => {
        const targetOrdinal = visualMonthOrdinal.value + position;
        const slotId = targetOrdinal - windowStartOrdinal.value;
        const dayHeights = slotDayHeights.value;
        const isInWindow = slotId >= 0 && slotId < dayHeights.length;
        const cellHeight = Math.max(
            32,
            isInWindow
                ? dayHeights[slotId]
                : CALENDAR_DAY_HEIGHTS.detail
        );
        const geometry = getDetailMonthCellGeometry(cellHeight);
        return {
            width: geometry.circleSize,
            height: geometry.dayLineHeight,
            fontSize: geometry.dayFontSize,
            lineHeight: geometry.dayLineHeight,
        };
    }, [position]);
    const glidingInkStyle = useAnimatedStyle(() => {
        if (!glide?.active.value) return { opacity: 0 };
        const slotId = visualMonthOrdinal.value - windowStartOrdinal.value;
        const cellHeight = Math.max(32, slotDayHeights.value[slotId] ?? CALENDAR_DAY_HEIGHTS.detail);
        const geometry = getDetailMonthCellGeometry(cellHeight);
        const cellWidth = getDetailMonthSelectionCellWidth(pageWidth);
        const { column, row } = glide.cell.value;
        return {
            opacity: 1,
            width: cellWidth * DETAIL_MONTH_GRID_COLUMN_COUNT,
            height: cellHeight * DETAIL_MONTH_GRID_ROW_COUNT,
            transform: [
                { translateX: -column * cellWidth - (cellWidth - geometry.circleSize) / 2 },
                { translateY: -row * cellHeight - (cellHeight - geometry.circleSize) / 2 },
            ],
        };
    }, [pageWidth]);
    const animatedDayProps = useAnimatedProps(() => {
        const targetOrdinal = visualMonthOrdinal.value + position;
        const slotId = targetOrdinal - windowStartOrdinal.value;
        const isInWindow = slotId >= 0
            && slotId < slotPageHeights.value.length
            && slotId < slotDayHeights.value.length;
        const selectedKey = resolveDetailMonthSelectionKeyOnUI(
            animatedSelectedDayKey.value,
            targetOrdinal
        );
        const selectedDate = selectedKey % 100;
        const text = isInWindow && selectedDate > 0
            ? String(selectedDate)
            : "";
        return {
            text,
            defaultValue: text,
        };
    }, [position]);
    return {
        animatedContainerStyle,
        animatedDayStyle,
        animatedDayProps,
        glidingInkStyle,
    };
}

/** 세 페이저 위치의 시각적 선택 표시를 격자 위에 합성한다. */
export function DetailMonthPagerSelectionLayer({
    children,
    pageWidth,
    firstDay,
    todayKey,
    animatedSelectedDayKey,
    visualMonthOrdinal,
    windowStartOrdinal,
    slotPageHeights,
    slotDayHeights,
    axis,
    monthAgendaFocus,
    selectedDayBackground,
    selectedDayText,
    selectedDayKey,
    reduceMotionEnabled,
    initialSelectedDayKey,
    initialVisualMonthOrdinal,
}: DetailMonthPagerSelectionLayerProps) {
    const glideCell = useSharedValue<DetailMonthSelectionCell>({ row: 0, column: 0 });
    const glideActive = useSharedValue(false);
    useAnimatedReaction(
        () => ({
            key: animatedSelectedDayKey.value,
            month: visualMonthOrdinal.value,
            axis: axis.value,
            weekFocused: (monthAgendaFocus?.value ?? 0) > 0,
        }),
        (selection, previousSelection) => {
            if (!previousSelection) return;
            if (reduceMotionEnabled || selection.axis !== 0 || selection.month !== previousSelection.month) {
                if (glideActive.value) {
                    cancelAnimation(glideCell);
                    glideActive.value = false;
                }
                return;
            }
            const cells = getDetailMonthGlideCells(previousSelection.key, selection.key, selection.month, firstDay);
            // The sheet lifts a single week. Stop crossing rows when it takes focus.
            const leading = getDetailMonthLeadingDayCountOnUI(selection.month, firstDay);
            const targetRow = Math.floor((leading + selection.key % 100 - 1) / DETAIL_MONTH_GRID_COLUMN_COUNT);
            const changesRow = cells && cells.from.row !== cells.to.row;
            const glidingAcrossRows = glideActive.value && glideCell.value.row !== targetRow;
            if (selection.weekFocused && (changesRow || glidingAcrossRows)) {
                cancelAnimation(glideCell);
                glideActive.value = false;
                return;
            }
            if (selection.key === previousSelection.key) return;
            if (!cells) {
                cancelAnimation(glideCell);
                glideActive.value = false;
                return;
            }
            if (!glideActive.value) glideCell.value = cells.from;
            glideActive.value = true;
            // Timing reads the current point on consecutive taps, including interrupted diagonals.
            glideCell.value = withTiming(cells.to, {
                duration: CALENDAR_TRANSITION_DURATION_MS,
                easing: Easing.out(Easing.cubic),
                reduceMotion: ReduceMotion.System,
            }, (finished) => {
                if (finished) glideActive.value = false;
            });
        },
        [firstDay, reduceMotionEnabled]
    );
    const settledDayStyle = useAnimatedStyle(() => ({ opacity: glideActive.value ? 0 : 1 }));
    const inkMonthKey = Math.floor(selectedDayKey / 100);
    const inkMonth = getDetailMonthPageModel(toDateString(Math.floor(inkMonthKey / 100), inkMonthKey % 100, 1), firstDay);
    const sharedGlyphOptions = {
        pageWidth,
        firstDay,
        todayKey,
        animatedSelectedDayKey,
        visualMonthOrdinal,
        windowStartOrdinal,
        slotPageHeights,
        slotDayHeights,
        axis,
        monthAgendaFocus,
        };
    const previous = useDetailMonthPagerSelectionGlyph({
        ...sharedGlyphOptions,
        position: -1,
    });
    const current = useDetailMonthPagerSelectionGlyph({
        ...sharedGlyphOptions,
        position: 0,
        glide: { cell: glideCell, active: glideActive },
    });
    const next = useDetailMonthPagerSelectionGlyph({
        ...sharedGlyphOptions,
        position: 1,
    });
    const glyphs = [
        { key: "previous", position: -1, ...previous },
        { key: "current", position: 0, ...current },
        { key: "next", position: 1, ...next },
    ] as const;

    return (
        <>
            {children}
            {glyphs.map((glyph) => {
                const initialKey = resolveDetailMonthSelectionKeyOnUI(
                    initialSelectedDayKey,
                    initialVisualMonthOrdinal + glyph.position
                );
                return (
                    <Reanimated.View
                        key={`selection-glyph-${glyph.key}`}
                        testID={`detail-month-selection-${glyph.key}`}
                        pointerEvents="none"
                        accessible={false}
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                        style={[
                            styles.detailMonthSelectionGlyph,
                            { backgroundColor: selectedDayBackground },
                            glyph.animatedContainerStyle,
                        ]}
                    >
                        <DetailMonthAnimatedTextInput
                            testID={`detail-month-selection-day-${glyph.key}`}
                            allowFontScaling={false}
                            editable={false}
                            caretHidden
                            pointerEvents="none"
                            accessible={false}
                            defaultValue={String(initialKey % 100)}
                            animatedProps={glyph.animatedDayProps as never}
                            underlineColorAndroid="transparent"
                            style={[
                                styles.detailMonthSelectionDayText,
                                { color: selectedDayText },
                                glyph.animatedDayStyle,
                                glyph.position === 0 && settledDayStyle,
                            ]}
                        />
                        {glyph.position === 0 ? (
                            // The circular mask reveals alternate ink without moving the grid's numerals.
                            <Reanimated.View style={[styles.glidingMonthSelectionInk, glyph.glidingInkStyle]}>
                                <DetailMonthGlidingInk month={inkMonth} color={selectedDayText} dayStyle={glyph.animatedDayStyle} />
                            </Reanimated.View>
                        ) : null}
                    </Reanimated.View>
                );
            })}
        </>
    );
}

const DetailMonthGlidingInk = React.memo(function DetailMonthGlidingInk({ month, color, dayStyle }: {
    month: DetailMonthPageModel;
    color: string;
    dayStyle: ReturnType<typeof useDetailMonthPagerSelectionGlyph>["animatedDayStyle"];
}) {
    return Array.from({ length: DETAIL_MONTH_GRID_ROW_COUNT }, (_, row) => (
        <View key={row} style={styles.glidingMonthSelectionRow}>
            {month.dates.slice(row * DETAIL_MONTH_GRID_COLUMN_COUNT, (row + 1) * DETAIL_MONTH_GRID_COLUMN_COUNT).map(date => (
                <View key={date.dateString} style={styles.glidingMonthSelectionCell}>
                    <Reanimated.Text allowFontScaling={false} style={[
                        styles.detailMonthSelectionDayText, { color }, dayStyle,
                        !date.dateString.startsWith(month.monthKey) && { opacity: 0.28 },
                    ]}>
                        {date.day}
                    </Reanimated.Text>
                </View>
            ))}
        </View>
    ));
});

const styles = createScheduleCalendarStyles({
    CALENDAR_CONTENT_BOTTOM_PADDING,
    CALENDAR_HEADER_SPACING,
    DETAIL_MONTH_GRID_HORIZONTAL_PADDING,
    WEEKDAY_HEADER_HEIGHT,
});
