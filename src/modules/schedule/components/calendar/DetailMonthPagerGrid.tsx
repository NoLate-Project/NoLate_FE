import React from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import type { DateData } from "react-native-calendars";
import Reanimated, { useAnimatedStyle } from "react-native-reanimated";

import {
    formatLunarCalendarDay,
    type CalendarDayMetadata,
} from "../../calendarMetadata";
import { getStackEventBackground } from "./stackCalendarAppearance";
import { getCalendarTodayAccent, getCalendarTodayBadge } from "./calendarTodayAccent";
import { useCalendarYearDateTarget } from "./CalendarYearDateHandoff";
import { CalendarWeekBlur } from "./CalendarWeekBlur";
import {
    DETAIL_MONTH_GRID_COLUMN_COUNT,
    DETAIL_MONTH_GRID_ROW_COUNT,
    getDetailMonthCellGeometry,
    getAgendaWeekFocusOffset,
    getDetailMonthPageModel,
    type DetailMonthCellGeometry,
    type DetailMonthPageModel,
    type DetailMonthPagerGridProps,
} from "./DetailMonthPagerSelection";
import {
    CALENDAR_CONTENT_BOTTOM_PADDING,
    CALENDAR_HEADER_SPACING,
    DETAIL_MONTH_GRID_HORIZONTAL_PADDING,
    WEEKDAY_HEADER_HEIGHT,
    type CalendarDayComponentProps,
} from "./scheduleCalendarModel";
import { createScheduleCalendarStyles } from "./ScheduleCalendar.styles";
import { CALENDAR_DAY_HEIGHTS } from "./viewMode";

export type DetailMonthGridCellProps = {
    model: DetailMonthPageModel;
    date: DateData;
    cellHeight: number;
    geometry: DetailMonthCellGeometry;
    marking?: CalendarDayComponentProps["marking"];
    metadata?: CalendarDayMetadata;
    todayDateString: string;
    isSelected?: boolean;
    showEventTitles?: boolean;
    selectionFill?: string;
    selectionInk?: string;
    textPrimary: string;
    textSecondary: string;
    colorMode: "dark" | "light";
    onPress: (day: DateData) => void;
};

/** 상세 월의 날짜 한 칸에 오늘·공휴일·음력·일정 표식을 조합하고 접근성 설명을 제공한다. */
export const DetailMonthGridCell = React.memo(function DetailMonthGridCell({
    model,
    date,
    cellHeight,
    geometry,
    marking,
    metadata,
    todayDateString,
    isSelected = false,
    showEventTitles = true,
    selectionFill,
    selectionInk,
    textPrimary,
    textSecondary,
    colorMode,
    onPress,
}: DetailMonthGridCellProps) {
    const isDisabled = date.dateString.slice(0, 7) !== model.monthKey;
    const handoffTarget = useCalendarYearDateTarget(isSelected && !isDisabled ? date.dateString : undefined, "grid");
    const isToday = date.dateString === todayDateString;
    const { fontScale } = useWindowDimensions();
    const weekday = new Date(
        date.year,
        date.month - 1,
        date.day
    ).getDay();
    const isSunday = weekday === 0;
    const isWeekend = isSunday || weekday === 6;
    const holidayNames = (metadata?.holidays ?? []).map(
        (holiday) => holiday.name
    );
    const hasHoliday = holidayNames.length > 0;
    const lunarText = formatLunarCalendarDay(metadata);
    const events = marking?.events ?? [];
    const todayBadge = fontScale <= 1.35
        ? getCalendarTodayBadge(colorMode, isSelected)
        : { backgroundColor: getCalendarTodayAccent(colorMode), textColor: "#ffffff" };
    const holidayAccent = colorMode === "dark" ? "#ff6961" : "#d92d20";
    const weekendDateColor = colorMode === "dark"
        ? "rgba(235,235,245,0.52)"
        : "rgba(60,60,67,0.52)";
    const dateTextColor = isToday
        ? todayBadge.textColor
        : hasHoliday || isSunday
            ? holidayAccent
            : isWeekend
                ? weekendDateColor
                : textPrimary;
    const holidayTop = geometry.circleTop + geometry.circleSize + 1;
    const markerTop = Math.min(
        cellHeight - 8,
        geometry.circleTop
            + geometry.circleSize
            + (hasHoliday ? geometry.holidayLineHeight + 2 : 3)
    );
    const labelSlots = Math.min(2, Math.floor((cellHeight - markerTop) / 14));
    const visibleTitles = showEventTitles ? events.slice(0, Math.max(0, labelSlots)) : [];
    const hiddenTitles = events.length - visibleTitles.length;
    const accessibilityLabel = [
        `${date.year}년 ${date.month}월 ${date.day}일`,
        isToday ? "오늘" : undefined,
        lunarText ?? undefined,
        hasHoliday ? `공휴일 ${holidayNames.join(", ")}` : undefined,
        events.length > 0 ? `${events.length}개의 일정` : "일정 없음",
    ].filter(Boolean).join(", ");

    return (
        <Pressable
            testID={`detail-month-cell-${model.monthKey}-${date.dateString}`}
            onPress={() => onPress(date)}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{
                disabled: false,
                selected: isSelected,
            }}
            style={({ pressed }) => [
                styles.detailMonthGridCell,
                styles.detailMonthGridDay,
                { height: cellHeight, opacity: pressed ? 0.55 : 1 },
            ]}
        >
                <View
                    ref={handoffTarget}
                    collapsable={!isSelected || isDisabled}
                    testID="calendar-day-circle"
                    style={[
                        styles.detailMonthGridDayCircle,
                        {
                            width: geometry.circleSize,
                            height: geometry.circleSize,
                            borderRadius: geometry.circleSize / 2,
                            marginTop: geometry.circleTop,
                            backgroundColor: isToday
                                ? todayBadge.backgroundColor
                                : selectionFill ?? "transparent",
                        },
                    ]}
                >
                    <Text
                        allowFontScaling={false}
                        style={[
                            styles.detailMonthGridDayText,
                            {
                                color: selectionInk ?? dateTextColor,
                                fontSize: geometry.dayFontSize,
                                lineHeight: geometry.dayLineHeight,
                                fontWeight: isToday ? "700" : "600",
                                opacity: isDisabled ? 0.28 : 1,
                            },
                        ]}
                    >
                        {date.day}
                    </Text>
                    {lunarText ? (
                        <Text
                            testID="calendar-lunar-date"
                            allowFontScaling={false}
                            numberOfLines={1}
                            style={[
                                styles.detailMonthGridLunarText,
                                {
                                    color: selectionInk ?? (isToday
                                        ? todayBadge.textColor
                                        : hasHoliday || isSunday ? holidayAccent : textSecondary),
                                    maxWidth: geometry.lunarMaxWidth,
                                    fontSize: geometry.lunarFontSize,
                                    lineHeight: geometry.lunarLineHeight,
                                    opacity: isDisabled ? 0.28 : 0.88,
                                },
                            ]}
                        >
                            {lunarText}
                        </Text>
                    ) : null}
                </View>

                {hasHoliday ? (
                    <Text
                        testID="calendar-holiday-name"
                        allowFontScaling={false}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={[
                            styles.detailMonthGridHolidayText,
                            {
                                top: holidayTop,
                                color: holidayAccent,
                                fontSize: geometry.holidayFontSize,
                                lineHeight: geometry.holidayLineHeight,
                                opacity: isDisabled ? 0.28 : 1,
                            },
                        ]}
                    >
                        {holidayNames.join(" · ")}
                    </Text>
                ) : null}

                {visibleTitles.length > 0 ? (
                    <View testID="detail-event-labels" style={[styles.eventLabels, { top: markerTop }]}>
                        {visibleTitles.map((event, index) => (
                            <View key={event.id} style={[styles.eventLabel, {
                                borderLeftColor: event.color,
                                backgroundColor: getStackEventBackground(event.color, true, colorMode),
                            }]}>
                                <Text numberOfLines={1} allowFontScaling={false} style={[styles.eventLabelText, { color: textPrimary }]}>
                                    {event.title}
                                </Text>
                                {index === visibleTitles.length - 1 && hiddenTitles > 0 && (
                                    <Text testID="detail-event-overflow" allowFontScaling={false} style={[styles.eventCount, { color: textSecondary }]}>+{hiddenTitles}</Text>
                                )}
                            </View>
                        ))}
                    </View>
                ) : events.length > 0 ? (
                    <View
                        testID="detail-event-markers"
                        style={[
                            styles.detailMonthGridMarkers,
                            { top: markerTop },
                        ]}
                    >
                        <View
                            testID="detail-event-dot"
                            style={[
                                styles.detailMonthGridDot,
                                { backgroundColor: events[0].color },
                            ]}
                        />
                    </View>
                ) : null}
        </Pressable>
    );
});

/** 월 격자에 실제로 보이는 날짜 데이터만 비교해 불필요한 전체 월 재렌더링을 막는다. */
export function areDetailMonthPagerGridPropsEqual(
    previous: DetailMonthPagerGridProps,
    next: DetailMonthPagerGridProps
): boolean {
    if (
        previous.day !== next.day
        || previous.selectedDay !== next.selectedDay
        || previous.firstDay !== next.firstDay
        || previous.detailCellHeight !== next.detailCellHeight
        || previous.todayDateString !== next.todayDateString
        || previous.textPrimary !== next.textPrimary
        || previous.textSecondary !== next.textSecondary
        || previous.colorMode !== next.colorMode
        || previous.calendarBackground !== next.calendarBackground
        || previous.monthAgendaFocus !== next.monthAgendaFocus
        || previous.monthAgendaExpanded !== next.monthAgendaExpanded
        || previous.onPress !== next.onPress
        || previous.onShift !== next.onShift
    ) return false;

    if (
        previous.markedDates === next.markedDates
        && previous.calendarDaysByDate === next.calendarDaysByDate
    ) return true;

    return getDetailMonthPageModel(next.day, next.firstDay).dates.every(
        ({ dateString }) => (
            previous.markedDates?.[dateString]
                === next.markedDates?.[dateString]
            && previous.calendarDaysByDate[dateString]
                === next.calendarDaysByDate[dateString]
        )
    );
}

/** 상세 월 한 페이지의 6주 날짜 격자를 그리며 숨겨진 주 행과 접근성 월 이동 동작을 함께 관리한다. */
export const DetailMonthPagerGrid = React.memo(
    function DetailMonthPagerGrid({
        day,
        selectedDay,
        firstDay,
        markedDates,
        calendarDaysByDate,
        detailCellHeight,
        todayDateString,
        textPrimary,
        textSecondary,
        colorMode,
        calendarBackground,
        monthAgendaFocus,
        monthAgendaExpanded = false,
        onPress,
        onShift,
    }: DetailMonthPagerGridProps) {
        const model = getDetailMonthPageModel(day, firstDay);
        const cellHeight = Math.max(
            32,
            detailCellHeight ?? CALENDAR_DAY_HEIGHTS.detail
        );
        const geometry = React.useMemo(() => getDetailMonthCellGeometry(cellHeight), [cellHeight]);
        const selectedIndex = model.dates.findIndex((date) => date.dateString === selectedDay);
        const selectedRow = Math.floor(selectedIndex / DETAIL_MONTH_GRID_COLUMN_COUNT);
        const rowsAfterSelection = model.weekCount - selectedRow - 1;
        const focusOffset = getAgendaWeekFocusOffset(selectedRow, cellHeight);
        const visibleWeekCount = model.weekCount;
        // Keep the month's layout intact as its rows slide under the sheet.
        // Shrinking its clipping view and translating the dates independently
        // can clip the focused week before its position has caught up.
        const weekFocusStyle = useAnimatedStyle(() => ({
            transform: [{ translateY: -focusOffset * (monthAgendaFocus?.value ?? 0) }],
        }));
        return (
            <View
                testID={`detail-month-grid-${model.monthKey}`}
                accessible={false}
                style={styles.detailMonthGrid}
            >
                <View
                    testID="detail-month-week-viewport"
                    style={[styles.detailMonthWeekViewport, { height: cellHeight * visibleWeekCount }]}
                >
                    <Reanimated.View style={weekFocusStyle}>
                        {Array.from(
                            { length: DETAIL_MONTH_GRID_ROW_COUNT },
                            (_, rowIndex) => {
                                const outsideMonth = rowIndex >= visibleWeekCount;
                                const hidden = outsideMonth || (
                                    monthAgendaExpanded && selectedRow >= 0 && rowIndex !== selectedRow
                                );
                                return (
                                    <View
                                        key={`${model.monthKey}-row-${rowIndex}`}
                                        testID={`detail-month-grid-row-${model.monthKey}-${rowIndex}`}
                                        accessibilityElementsHidden={hidden}
                                        aria-hidden={hidden}
                                        importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
                                        pointerEvents={hidden ? "none" : "auto"}
                                        style={[
                                            styles.detailMonthGridRow,
                                            { height: cellHeight },
                                            monthAgendaExpanded && rowIndex === selectedRow && {
                                                borderRadius: 12,
                                                backgroundColor: colorMode === "dark" ? "#152030" : "#F1F6FF",
                                            },
                                            outsideMonth && styles.detailMonthGridHiddenRow,
                                        ]}
                                    >
                                        {model.dates.slice(
                                            rowIndex * DETAIL_MONTH_GRID_COLUMN_COUNT,
                                            (rowIndex + 1)
                                                * DETAIL_MONTH_GRID_COLUMN_COUNT
                                        ).map((date) => (
                                            <DetailMonthGridCell
                                                key={`${model.monthKey}-${date.dateString}`}
                                                model={model}
                                                date={date}
                                                cellHeight={cellHeight}
                                                geometry={geometry}
                                                marking={markedDates?.[date.dateString]}
                                                metadata={
                                                    calendarDaysByDate[date.dateString]
                                                }
                                                todayDateString={todayDateString}
                                                isSelected={date.dateString === selectedDay}
                                                textPrimary={textPrimary}
                                                textSecondary={textSecondary}
                                                colorMode={colorMode}
                                                onPress={onPress}
                                            />
                                        ))}
                                    </View>
                                );
                            }
                        )}
                        {monthAgendaFocus && selectedRow >= 0 ? (
                            <>
                                {selectedRow > 0 ? (
                                    <CalendarWeekBlur
                                        top={0}
                                        height={selectedRow * cellHeight}
                                        dark={colorMode === "dark"}
                                        focus={monthAgendaFocus}
                                        backgroundColor={calendarBackground}
                                    />
                                ) : null}
                                {rowsAfterSelection > 0 ? (
                                    <CalendarWeekBlur
                                        top={(selectedRow + 1) * cellHeight}
                                        height={rowsAfterSelection * cellHeight}
                                        dark={colorMode === "dark"}
                                        focus={monthAgendaFocus}
                                        backgroundColor={calendarBackground}
                                    />
                                ) : null}
                            </>
                        ) : null}
                    </Reanimated.View>
                </View>
                <View
                    testID={`detail-month-adjuster-${model.monthKey}`}
                    accessible
                    accessibilityRole="adjustable"
                    accessibilityLabel={`${model.monthKey} 월 이동`}
                    accessibilityActions={[
                        { name: "decrement", label: "이전 달" },
                        { name: "increment", label: "다음 달" },
                    ]}
                    onAccessibilityAction={(event) => {
                        if (event.nativeEvent.actionName === "decrement") {
                            onShift(-1);
                        } else if (
                            event.nativeEvent.actionName === "increment"
                        ) {
                            onShift(1);
                        }
                    }}
                    style={styles.detailMonthAccessibilityAdjuster}
                />
            </View>
        );
    },
    areDetailMonthPagerGridPropsEqual
);

const styles = createScheduleCalendarStyles({
    CALENDAR_CONTENT_BOTTOM_PADDING,
    CALENDAR_HEADER_SPACING,
    DETAIL_MONTH_GRID_HORIZONTAL_PADDING,
    WEEKDAY_HEADER_HEIGHT,
});
