import BrandedLoader from "../../../../ui/BrandedLoader";
import styles from "./ScheduleAgendaViews.styles";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
    AccessibilityInfo,
    ActionSheetIOS,
    Alert,
    Animated,
    Easing,
    type GestureResponderEvent,
    type LayoutChangeEvent,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
    PanResponder,
    type PanResponderGestureState,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
    useWindowDimensions,
} from "react-native";
import { GestureDetector, type PanGesture } from "react-native-gesture-handler";
import Reanimated, { Easing as ReanimatedEasing, LinearTransition, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { useCalendarYearDateTarget } from "../calendar/CalendarYearDateHandoff";

import { useTheme } from "../../../theme/ThemeContext";
import type { CalendarScope } from "../../calendarScope";
import {
    buildMonthAgendaSections,
    getSelectedDayAgendaItems,
    getVisibleMonthAgendaItems,
} from "../../agendaLayout";
import {
    MONTH_AGENDA_GESTURE,
    getMonthAgendaGestureTarget,
    getMonthAgendaSteppedTarget,
    shouldClaimMonthAgendaGesture,
    type MonthAgendaPanelKind,
    type MonthAgendaSteppedTarget,
} from "../../calendarMotion";
import { getAgendaTimeMs } from "../../scheduleTravelClock";
import { ScheduleBannerAd } from "../../../advertising/ScheduleBannerAd";
import type { ScheduleItem } from "../../types";
import { getFloatingActionBarClearance } from "../shared/floatingActionBarLayout";
import { MONTH_AGENDA_SHEET_HEADER_HEIGHT } from "../calendar/viewMode";
import { getTodayDateString } from "../calendar/scheduleCalendarModel";
import { useCalendarMinute } from "../calendar/useCalendarMinute";
import { useSystemReduceMotion } from "../../../performance/useSystemReduceMotion";
import ScheduleAgendaCard from "./ScheduleAgendaCard";
import AgendaNowLine from "./AgendaNowLine";
import { useCollapsedAgendaClock } from "./useCollapsedAgendaClock";
import { savedAgendaReflow, savedAgendaRowEntry, useAgendaSavedInsertion } from "./useAgendaSavedInsertion";
import type { ScheduleSwipeActionResolver } from "../ScheduleSwipeActions";
import ScheduleIcon from "../shared/ScheduleIcon";

const WEEKDAY_SHORT = ["일", "월", "화", "수", "목", "금", "토"];
const agendaClockLayout = LinearTransition.duration(280)
    .easing(ReanimatedEasing.out(ReanimatedEasing.cubic))
    .reduceMotion(ReduceMotion.System);

function getCompactSectionLabels(dateKey: string) {
    const date = new Date(`${dateKey}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
        return { dateLabel: dateKey, weekdayLabel: "" };
    }

    const weekday = WEEKDAY_SHORT[date.getDay()];
    return {
        dateLabel: `${date.getMonth() + 1}월 ${date.getDate()}일`,
        weekdayLabel: `${weekday}요일`,
    };
}

type AgendaCategoryOption = {
    id: string;
    title: string;
};

function getAgendaCategoryOptions(items: ScheduleItem[]): AgendaCategoryOption[] {
    const unique = new Map<string, AgendaCategoryOption>();
    items.forEach((item) => {
        if (!item.category?.id || unique.has(item.category.id)) return;
        unique.set(item.category.id, {
            id: item.category.id,
            title: item.category.title,
        });
    });
    return [...unique.values()];
}

type AgendaStateProps = {
    items: ScheduleItem[];
    loading: boolean;
    error: string | null;
    bottomInset: number;
    onPressRetry: () => void;
    onOpenSchedule: (id: string, restoreFocus?: () => void) => void;
    getScheduleSwipeActions?: ScheduleSwipeActionResolver;
    onRequestScheduleActions?: (item: ScheduleItem) => void;
    onOpenRouteSetup?: (id: string) => void;
    returnHighlight?: { id: string; opacity: Animated.Value };
    focusTarget?: AgendaFocusTarget;
};

export type AgendaFocusTarget = { id: string; run: string };

export type AgendaSheetDisclosure = {
    expanded: boolean;
    onChange: (expanded: boolean) => void;
    onToggle?: () => void;
    pan?: PanGesture;
};

type SelectedDayAgendaPanelProps = AgendaStateProps & {
    sheetDisclosure?: AgendaSheetDisclosure;
    showCalendarBanner?: boolean;
    selectedDay: string;
    onRequestViewMode: (mode: MonthAgendaSteppedTarget) => void;
    savedItemId?: string;
    saveReturnVisible?: boolean;
    reduceEntryMotion?: boolean;
};

type AgendaDayContent = {
    visit: number;
    date: string;
    items: ScheduleItem[];
    allDayCount: number;
    loading: boolean;
    error: string | null;
    entry?: AgendaDayEntry;
};

type AgendaDayEntry = {
    direction: -1 | 1;
    progress: Animated.Value;
    duration: number;
};

type AgendaDayTransition = AgendaDayEntry & { outgoing?: AgendaDayContent };

type MonthAgendaListProps = AgendaStateProps & {
    visibleMonth: string;
    calendarScope?: CalendarScope;
    showCalendarBanner?: boolean;
    onRequestViewMode: (mode: MonthAgendaSteppedTarget) => void;
    categoryFilter?: {
        id: string | null;
        onChange: (id: string | null) => void;
        handledSavedItem?: string;
        onHandleSavedItem: (id: string) => void;
    };
    entryDate?: string;
    entryLayoutTransitionActive?: boolean;
    savedEntry?: { itemId: string; categoryId?: string };
    saveReturnVisible?: boolean;
    reduceEntryMotion?: boolean;
};

type AgendaScrollAnchor = { date: string; offsetWithinSection: number };

function useLoadedAgendaOpacity(loading: boolean, hasVisibleResults: boolean) {
    const reduceMotion = useReducedMotion();
    const wasLoading = useRef(loading);
    const opacity = useRef(new Animated.Value(1)).current;

    useLayoutEffect(() => {
        const reveal = wasLoading.current && !loading && hasVisibleResults && !reduceMotion;
        wasLoading.current = loading;
        opacity.setValue(reveal ? 0 : 1);
        if (!reveal) return;

        const animation = Animated.timing(opacity, {
            toValue: 1,
            duration: 160,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
            isInteraction: false,
        });
        animation.start();
        return () => animation.stop();
    }, [hasVisibleResults, loading, opacity, reduceMotion]);

    return opacity;
}

function useAgendaEntryHighlight(entryId: string | undefined, ready: boolean, reduceMotion: boolean) {
    const opacity = useRef(new Animated.Value(0)).current;
    const shownEntry = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (!entryId || !ready || shownEntry.current === entryId) return;
        shownEntry.current = entryId;
        if (reduceMotion) return;
        opacity.setValue(0.08);
        const fade = Animated.timing(opacity, {
            toValue: 0,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
            isInteraction: false,
        });
        fade.start();
        return () => {
            fade.stop();
            opacity.setValue(0);
        };
    }, [entryId, opacity, ready, reduceMotion]);
    return opacity;
}

function useAgendaReturnFocus(
    target: AgendaFocusTarget | undefined,
    ready: boolean,
    scrollRef: React.RefObject<ScrollView | null>,
    getTopClearance?: () => number,
    keepVisible?: React.RefObject<{ height: number; y: number }>,
) {
    const cardRef = useRef<View>(null);
    const contentRef = useRef<View>(null);
    const [positionedRun, setPositionedRun] = useState<string>();
    const run = target?.run;
    useEffect(() => {
        if (!run || !ready || positionedRun === run) return;
        let active = true;
        let focusFrame: number | undefined;
        const frame = requestAnimationFrame(() => {
            const card = cardRef.current;
            const scroll = scrollRef.current;
            const content = contentRef.current;
            if (!card || !scroll || !content) return;
            const focus = () => {
                if (!active || card !== cardRef.current) return;
                setPositionedRun(run);
                AccessibilityInfo.sendAccessibilityEvent?.(card, 'focus');
            };
            card.measureLayout(content, (_x, y, _width, height) => {
                if (!active || card !== cardRef.current) return;
                const clearance = getTopClearance?.() ?? 0;
                const viewport = keepVisible?.current;
                const bottom = y + (Number.isFinite(height) ? height : 0);
                if (!viewport?.height || y < viewport.y + clearance || bottom > viewport.y + viewport.height) {
                    scroll.scrollTo({ y: Math.max(0, y - clearance - 8), animated: false });
                }
                focusFrame = requestAnimationFrame(focus);
            }, focus);
        });
        return () => {
            active = false;
            cancelAnimationFrame(frame);
            if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
        };
    }, [getTopClearance, keepVisible, positionedRun, ready, run, scrollRef]);
    return { cardRef, contentRef, positionedRun };
}

function AgendaInlineState({
    loading,
    error,
    emptyText,
    onPressRetry,
}: {
    loading: boolean;
    error: string | null;
    emptyText: string;
    onPressRetry: () => void;
}) {
    const { colors } = useTheme();

    if (loading) {
        return (
            <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLiveRegion="polite"
                accessibilityLabel="일정을 불러오는 중이에요"
                style={[styles.emptyState, styles.loadingState]}
            >
                <BrandedLoader size="inline" accessibilityLabel="일정을 불러오는 중이에요" />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    일정을 불러오는 중이에요
                </Text>
            </View>
        );
    }

    if (!error) {
        return (
            <View style={styles.emptyState}>
                <ScheduleIcon name="calendar" role="toolbar" color={colors.textSecondary} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    {emptyText}
                </Text>
            </View>
        );
    }

    return (
        <Pressable
            accessibilityRole={error ? "button" : undefined}
            accessibilityLabel={error ? `${error}. 다시 조회` : undefined}
            disabled={!error}
            onPress={error ? onPressRetry : undefined}
            style={({ pressed }) => [
                styles.emptyState,
                { opacity: pressed ? 0.58 : 1 },
            ]}
        >
            <ScheduleIcon name="refresh" role="toolbar" color={colors.textSecondary} />
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {error}
            </Text>
        </Pressable>
    );
}

function MonthAgendaPanelGestureHandle({
    panelKind,
    sheetDisclosure,
    sheetHeading,
    sheetAccessibilityLabel,
    onRequestViewMode,
}: {
    panelKind: MonthAgendaPanelKind;
    sheetDisclosure?: AgendaSheetDisclosure;
    sheetHeading?: React.ReactNode;
    sheetAccessibilityLabel?: string;
    onRequestViewMode: (mode: MonthAgendaSteppedTarget) => void;
}) {
    const { mode } = useTheme();
    const handleDragY = useRef(new Animated.Value(0)).current;
    const gestureInvalidatedByMultitouchRef = useRef(false);
    const nativePan = sheetDisclosure?.pan;
    const fallbackDisclosure = nativePan ? undefined : sheetDisclosure;
    const handlePanResponder = useMemo(() => {
        if (nativePan) return undefined;
        const hasMultipleTouches = (
            event: GestureResponderEvent,
            gestureState?: PanResponderGestureState
        ) => {
            const reportedTouchCount = event.nativeEvent?.touches?.length ?? 0;
            const activeTouchCount = reportedTouchCount > 0
                ? reportedTouchCount
                : (gestureState?.numberActiveTouches ?? 0);
            return activeTouchCount > 1;
        };
        const settleHandle = () => {
            Animated.spring(handleDragY, {
                toValue: 0,
                damping: 18,
                stiffness: 240,
                mass: 0.72,
                useNativeDriver: true,
            }).start();
        };
        const prepareGesture = (
            event: GestureResponderEvent,
            gestureState: PanResponderGestureState
        ) => {
            gestureInvalidatedByMultitouchRef.current = hasMultipleTouches(
                event,
                gestureState
            );
            return false;
        };
        const shouldClaimGesture = (
            event: GestureResponderEvent,
            gestureState: PanResponderGestureState
        ) => {
            if (hasMultipleTouches(event, gestureState)) {
                gestureInvalidatedByMultitouchRef.current = true;
                return false;
            }
            if (gestureInvalidatedByMultitouchRef.current) return false;
            return shouldClaimMonthAgendaGesture(
                gestureState.dx,
                gestureState.dy
            );
        };
        const cancelGesture = () => {
            gestureInvalidatedByMultitouchRef.current = false;
            settleHandle();
        };

        return PanResponder.create({
            onStartShouldSetPanResponder: prepareGesture,
            onStartShouldSetPanResponderCapture: prepareGesture,
            onMoveShouldSetPanResponder: shouldClaimGesture,
            onMoveShouldSetPanResponderCapture: shouldClaimGesture,
            onPanResponderGrant: (event, gestureState) => {
                if (
                    gestureInvalidatedByMultitouchRef.current
                    || hasMultipleTouches(event, gestureState)
                ) {
                    gestureInvalidatedByMultitouchRef.current = true;
                    settleHandle();
                    return;
                }
                handleDragY.stopAnimation();
            },
            onPanResponderMove: (event, gestureState) => {
                if (hasMultipleTouches(event, gestureState)) {
                    gestureInvalidatedByMultitouchRef.current = true;
                    settleHandle();
                    return;
                }
                if (gestureInvalidatedByMultitouchRef.current) return;
                const translatedY = Math.max(
                    -MONTH_AGENDA_GESTURE.handleTravel,
                    Math.min(
                        MONTH_AGENDA_GESTURE.handleTravel,
                        gestureState.dy * 0.24
                    )
                );
                handleDragY.setValue(translatedY);
            },
            onPanResponderRelease: (event, gestureState) => {
                if (
                    gestureInvalidatedByMultitouchRef.current
                    || hasMultipleTouches(event, gestureState)
                ) {
                    gestureInvalidatedByMultitouchRef.current = false;
                    settleHandle();
                    return;
                }
                if (fallbackDisclosure) {
                    const gesture = getMonthAgendaGestureTarget(gestureState.dy, gestureState.vy);
                    if (gesture && fallbackDisclosure.expanded !== (gesture === "expand")) {
                        fallbackDisclosure.onChange(gesture === "expand");
                    } else {
                        settleHandle();
                    }
                    return;
                }
                settleHandle();
                const target = getMonthAgendaSteppedTarget(panelKind, gestureState.dy, gestureState.vy);
                if (target) onRequestViewMode(target);
            },
            onPanResponderTerminate: cancelGesture,
            onPanResponderTerminationRequest: () => false,
        });
    }, [fallbackDisclosure, handleDragY, nativePan, onRequestViewMode, panelKind]);

    const isDetail = panelKind === "detail";
    const accessibilityActions = isDetail
        ? [
            { name: "increment" as const, label: "목록형으로 변경" },
        ]
        : [
            { name: "decrement" as const, label: "상세형으로 변경" },
        ];

    const handleAccessibilityAction = (actionName: string) => {
        if (panelKind === "detail") {
            if (actionName === "increment") {
                onRequestViewMode("list");
            }
            return;
        }

        if (actionName === "decrement") {
            onRequestViewMode("detail");
        }
    };

    const handle = (
        <View
            testID={`month-agenda-${panelKind}-gesture-handle`}
            {...handlePanResponder?.panHandlers}
            style={styles.panelGestureHandle}
        >
            {sheetDisclosure ? (
                <Pressable
                    testID="agenda-sheet-toggle"
                    accessibilityRole="button"
                    accessibilityLabel={sheetAccessibilityLabel}
                    accessibilityHint={sheetDisclosure.expanded ? "하루 일정 접기" : "하루 일정 펼치기"}
                    accessibilityState={{ expanded: sheetDisclosure.expanded }}
                    style={({ pressed }) => [
                        styles.sheetHeader,
                        { height: MONTH_AGENDA_SHEET_HEADER_HEIGHT, opacity: pressed ? 0.72 : 1 },
                    ]}
                    onPress={sheetDisclosure.onToggle ?? (() => sheetDisclosure.onChange(!sheetDisclosure.expanded))}
                >
                    <Animated.View style={[styles.panelHandle, mode === "dark" ? styles.panelHandleDark : styles.panelHandleLight,
                        { transform: [{ translateY: handleDragY }] }]} />
                    {sheetHeading}
                </Pressable>
            ) : <Animated.View
                testID="month-agenda-panel-handle"
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="일정 보기 방식"
                accessibilityHint={isDetail
                    ? "위로 밀면 목록형으로 전환됩니다"
                    : "아래로 당기면 상세형으로 전환됩니다"}
                accessibilityValue={{ text: isDetail ? "상세형" : "목록형" }}
                accessibilityActions={accessibilityActions}
                onAccessibilityAction={({ nativeEvent }) => (
                    handleAccessibilityAction(nativeEvent.actionName)
                )}
                hitSlop={{ top: 8, right: 12, bottom: 8, left: 12 }}
                style={[
                    styles.panelHandleHitArea,
                    { transform: [{ translateY: handleDragY }] },
                ]}
            >
                <View
                    style={[
                        styles.panelHandle,
                        mode === "dark"
                            ? styles.panelHandleDark
                            : styles.panelHandleLight,
                    ]}
                />
            </Animated.View>}
        </View>
    );
    return nativePan ? (
        <GestureDetector gesture={nativePan}>{handle}</GestureDetector>
    ) : handle;
}

/** 월간 상세형 하단에 표시되는 선택일 일정 패널. */
export function SelectedDayAgendaPanel(props: SelectedDayAgendaPanelProps) {
    const { sheetDisclosure, selectedDay, items, loading, error, onRequestViewMode,
        savedItemId, saveReturnVisible = true, reduceEntryMotion = true } = props;
    const { colors } = useTheme();
    const { fontScale } = useWindowDimensions();
    const useDailyCards = fontScale <= 1.35;
    const reduceMotion = useSystemReduceMotion();
    const animateDayChanges = Platform.OS === "ios" && Boolean(sheetDisclosure) && !reduceMotion;
    const dayItems = useMemo(() => getSelectedDayAgendaItems(items, selectedDay), [items, selectedDay]);
    const insertion = useAgendaSavedInsertion({
        id: savedItemId,
        visible: saveReturnVisible,
        ready: !loading && !error && dayItems.some(item => item.id === savedItemId),
        reduceMotion: reduceMotion || reduceEntryMotion,
    });
    const { selectedItems, allDayCount } = useMemo(() => {
        const visibleItems = insertion.heldId
            ? dayItems.filter(item => item.id !== insertion.heldId) : dayItems;
        if (!useDailyCards) return { selectedItems: visibleItems, allDayCount: 0 };
        const allDay = visibleItems.filter(item => item.allDay);
        return {
            selectedItems: [...allDay, ...visibleItems.filter(item => !item.allDay)],
            allDayCount: allDay.length,
        };
    }, [dayItems, insertion.heldId, useDailyCards]);
    const [selection, setSelection] = useState<{
        date: string;
        visit: number;
        transition?: AgendaDayTransition;
    }>({ date: selectedDay, visit: 0 });
    const committedDay = useRef<AgendaDayContent>(null);
    const transition = animateDayChanges ? selection.transition : undefined;
    const entry = useMemo((): AgendaDayEntry | undefined => transition && ({
        direction: transition.direction, progress: transition.progress, duration: transition.duration,
    }), [transition]);
    const currentDay = useMemo((): AgendaDayContent => ({
        date: selectedDay, visit: selection.visit, items: selectedItems, allDayCount, loading, error, entry,
    }), [selectedDay, selection.visit, selectedItems, allDayCount, loading, error, entry]);

    // Keep the previous viewport mounted so it leaves from its actual scroll position.
    if (selection.date !== selectedDay) {
        const previousDay = committedDay.current;
        const shouldAnimate = animateDayChanges && saveReturnVisible && !insertion.heldId && previousDay
            && previousDay.date.slice(0, 7) === selectedDay.slice(0, 7);
        setSelection({
            date: selectedDay,
            visit: selection.visit + 1,
            transition: shouldAnimate ? {
                direction: selectedDay > previousDay.date ? 1 : -1,
                outgoing: previousDay.items.length > 0 && !previousDay.loading && !previousDay.error
                    ? previousDay : undefined,
                progress: new Animated.Value(0),
                duration: getAgendaDateTransitionDuration(selectedItems.length),
            } : undefined,
        });
    }
    useLayoutEffect(() => {
        committedDay.current = currentDay;
    }, [currentDay]);

    useLayoutEffect(() => {
        if (!selection.transition) return;
        const clearTransition = () => setSelection(current => (
            current === selection ? { date: current.date, visit: current.visit } : current
        ));
        if (!transition) {
            clearTransition();
            return;
        }
        const animation = Animated.timing(transition.progress, {
            toValue: 1,
            duration: transition.duration,
            easing: Easing.linear,
            useNativeDriver: true,
            isInteraction: false,
        });
        animation.start(({ finished }) => { if (finished) clearTransition(); });
        return () => animation.stop();
    }, [selection, transition]);

    const selectedLabels = getCompactSectionLabels(selectedDay);
    const sheetStatus = error ? "불러오기 실패" : loading ? "불러오는 중" : `일정 ${selectedItems.length}개`;
    const heading = (
        <View testID="selected-day-agenda-heading" style={[styles.selectedDayHeading, sheetDisclosure && styles.sheetDateRow]}>
            <View style={styles.sectionHeading}>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.6} style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                    {selectedLabels.dateLabel}
                </Text>
                <Text maxFontSizeMultiplier={1.6} style={[styles.sectionWeekday, sheetDisclosure && styles.sheetWeekday, { color: colors.textSecondary }]}>
                    {selectedLabels.weekdayLabel}
                </Text>
            </View>
            {sheetDisclosure && !loading && !error && selectedItems.length > 0
                ? <Text maxFontSizeMultiplier={1.4} style={[styles.sheetCount, { color: colors.textSecondary }]}>{sheetStatus}</Text>
                : null}
        </View>
    );
    return (
        <View
            style={[
                styles.agendaPanelSurface,
                sheetDisclosure && styles.calendarSheetSurface,
                {
                    backgroundColor: sheetDisclosure ? colors.surface : colors.calendarBackground,
                    borderColor: colors.border,
                },
            ]}
        >
            <MonthAgendaPanelGestureHandle
                panelKind="detail"
                sheetDisclosure={sheetDisclosure}
                sheetHeading={sheetDisclosure ? heading : undefined}
                sheetAccessibilityLabel={sheetDisclosure
                    ? `${selectedLabels.dateLabel} ${selectedLabels.weekdayLabel}, ${sheetStatus}`
                    : undefined}
                onRequestViewMode={onRequestViewMode}
            />
            {!sheetDisclosure ? heading : null}
            <View style={styles.dayMotionViewport}>
                {transition?.outgoing && (
                    <SelectedDayAgendaBody key={transition.outgoing.visit} {...props}
                        day={transition.outgoing} useDailyCards={useDailyCards}
                        transition={transition} outgoing />
                )}
                <SelectedDayAgendaBody key={currentDay.visit} {...props}
                    day={currentDay} useDailyCards={useDailyCards} transition={transition}
                    savedInsertionId={insertion.insertingId} savedReflow={Boolean(insertion.heldId || insertion.insertingId)} />
            </View>
        </View>
    );
}

const AGENDA_ENTRY_STYLE_COUNT = 8;
const AGENDA_DATE_EXIT_MS = 100;
const AGENDA_DATE_ROW_START_MS = 92;
const AGENDA_DATE_ROW_SPACING_MS = 52;
const AGENDA_DATE_ROW_ENTER_MS = 156;

export function getAgendaDateTransitionDuration(itemCount: number) {
    const lastRow = Math.min(Math.max(itemCount - 1, 0), AGENDA_ENTRY_STYLE_COUNT - 1);
    return AGENDA_DATE_ROW_START_MS + lastRow * AGENDA_DATE_ROW_SPACING_MS + AGENDA_DATE_ROW_ENTER_MS;
}

function getAgendaEntryStyle(entry: AgendaDayEntry, index: number) {
    const lastStart = entry.duration - AGENDA_DATE_ROW_ENTER_MS;
    const start = Math.min(AGENDA_DATE_ROW_START_MS + index * AGENDA_DATE_ROW_SPACING_MS, lastStart);
    const progress = entry.progress.interpolate({
        inputRange: [start, start + 56, start + AGENDA_DATE_ROW_ENTER_MS].map(ms => ms / entry.duration),
        outputRange: [0, 0.60, 1],
        extrapolate: "clamp",
    });
    return {
        opacity: progress,
        transform: [
            { translateX: progress.interpolate({
                inputRange: [0, 1], outputRange: [20 * entry.direction, 0],
            }) },
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [11, 0] }) },
        ],
    };
}

function SelectedDayAgendaBody({
    day,
    useDailyCards,
    transition,
    savedInsertionId,
    savedReflow = false,
    outgoing = false,
    sheetDisclosure,
    showCalendarBanner = false,
    bottomInset,
    onPressRetry,
    onOpenSchedule,
    getScheduleSwipeActions,
    onRequestScheduleActions,
    onOpenRouteSetup,
    returnHighlight,
    focusTarget,
    savedItemId,
    saveReturnVisible = true,
    reduceEntryMotion = true,
}: SelectedDayAgendaPanelProps & {
    day: AgendaDayContent;
    useDailyCards: boolean;
    transition?: AgendaDayTransition;
    savedInsertionId?: string;
    savedReflow?: boolean;
    outgoing?: boolean;
}) {
    const { colors } = useTheme();
    const { date: selectedDay, items: selectedItems, allDayCount, loading, error } = day;
    const showFooterBanner = showCalendarBanner && sheetDisclosure?.expanded && !outgoing
        && !loading && !error && selectedItems.length > 0;
    const clockEnabled = Boolean(sheetDisclosure && useDailyCards && !loading && !error);
    const now = useCalendarMinute(clockEnabled && !outgoing);
    const showsNow = clockEnabled && selectedDay === getTodayDateString(now);
    const pinnedNow = showsNow && allDayCount === selectedItems.length;
    const nextTimedRow = showsNow && !pinnedNow
        ? selectedItems.findIndex(item => !item.allDay && getAgendaTimeMs(item) > now.getTime())
        : -1;
    const nowLineIndex = showsNow && !pinnedNow
        ? (nextTimedRow < 0 ? selectedItems.length : nextTimedRow) : -1;
    const scrollRef = useRef<ScrollView>(null);
    const viewport = useRef({ height: 0, y: 0 });
    const collapsedClock = useCollapsedAgendaClock({
        selectedDay, scrollRef, index: nowLineIndex,
        enabled: !outgoing && nowLineIndex >= 0 && !sheetDisclosure?.expanded,
    });
    const clockLayout = savedReflow ? savedAgendaReflow
        : !outgoing && nowLineIndex >= 0 ? agendaClockLayout : undefined;
    const entry = day.entry;
    const entryStyles = useMemo(() => entry && Array.from({ length: AGENDA_ENTRY_STYLE_COUNT },
        (_, index) => getAgendaEntryStyle(entry, index)), [entry]);
    const entryStyle = (index = 0) => entryStyles?.[Math.min(index, AGENDA_ENTRY_STYLE_COUNT - 1)];
    const renderInlineClock = (before: boolean, after: boolean, index: number) => (
        <Reanimated.View key="now" layout={clockLayout} onLayout={collapsedClock.onMarkerLayout}
            style={[styles.nowMovingRow, { backgroundColor: colors.surface }]}>
            {outgoing ? <View style={styles.nowRow} /> : <Animated.View style={entryStyle(index)}>
                <AgendaNowLine now={now} before={before} after={after} />
            </Animated.View>}
        </Reanimated.View>
    );
    const loadedOpacity = useLoadedAgendaOpacity(loading, !error && selectedItems.length > 0);
    const revealTarget = focusTarget ?? (savedItemId ? { id: savedItemId, run: `save-${savedItemId}` } : undefined);
    const revealReady = !outgoing && (!sheetDisclosure || sheetDisclosure.expanded) && saveReturnVisible
        && !loading && !error && selectedItems.some(item => item.id === revealTarget?.id);
    const returnFocus = useAgendaReturnFocus(revealTarget, revealReady, scrollRef, undefined,
        savedInsertionId ? viewport : undefined);
    const savedRowHighlight = useAgendaEntryHighlight(
        savedItemId,
        revealReady && returnFocus.positionedRun === `save-${savedItemId}`,
        reduceEntryMotion
    );
    const focusHighlight = useAgendaEntryHighlight(focusTarget?.run, revealReady, reduceEntryMotion);
    const exitStyle = outgoing && transition ? {
        opacity: transition.progress.interpolate({
            inputRange: [0, AGENDA_DATE_EXIT_MS / transition.duration], outputRange: [1, 0], extrapolate: "clamp",
        }),
        transform: [{ translateX: transition.progress.interpolate({
            inputRange: [0, AGENDA_DATE_EXIT_MS / transition.duration], outputRange: [0, -22 * transition.direction], extrapolate: "clamp",
        }) }],
    } : undefined;

    return (
        <Animated.View
            style={[styles.dayMotionLayer, exitStyle]}
            pointerEvents={outgoing ? "none" : "auto"}
            accessibilityElementsHidden={outgoing}
            importantForAccessibility={outgoing ? "no-hide-descendants" : "auto"}
        >
            {pinnedNow ? (
                outgoing ? <View style={[styles.nowRow, styles.nowPinned]} /> : (
                    <Animated.View style={entryStyle()}><AgendaNowLine now={now} pinned /></Animated.View>
                )
            ) : null}

            <ScrollView
                key={sheetDisclosure ? selectedDay : undefined}
                ref={scrollRef}
                innerViewRef={returnFocus.contentRef as React.RefObject<View>}
                onLayout={event => {
                    viewport.current.height = event.nativeEvent.layout.height;
                    collapsedClock.onViewportLayout(event);
                }}
                onScroll={event => {
                    viewport.current.y = event.nativeEvent.contentOffset.y;
                    collapsedClock.onScroll(event);
                }}
                onScrollBeginDrag={collapsedClock.onScrollBeginDrag}
                scrollEventThrottle={32}
                style={[
                    styles.scroll,
                    { marginBottom: getFloatingActionBarClearance(bottomInset) },
                ]}
                contentContainerStyle={[
                    styles.selectedDayContent,
                    sheetDisclosure && styles.sheetScheduleContent,
                    pinnedNow && styles.sheetScheduleAfterClock,
                    styles.floatingBarContentEnd,
                    showFooterBanner && styles.expandedAgendaContent,
                ]}
                showsVerticalScrollIndicator={false}
                scrollEnabled={!outgoing}
            >
                {loading || error || selectedItems.length === 0 ? (
                    <Animated.View style={!loading && !error ? entryStyle() : undefined}>
                        <AgendaInlineState loading={loading} error={error}
                            emptyText="일정이 없어요" onPressRetry={onPressRetry} />
                    </Animated.View>
                ) : (
                    <Animated.View
                        testID="selected-day-agenda-group"
                        style={[
                            useDailyCards && !sheetDisclosure ? styles.selectedDayCardList : styles.selectedDayGroup,
                            { opacity: loadedOpacity },
                        ]}
                    >
                        {[
                            ...selectedItems.flatMap((item, index) => [
                                index > 0 && (sheetDisclosure && useDailyCards
                                    ? index <= allDayCount
                                    : !useDailyCards || index === allDayCount) ? (
                                    <View
                                        key={`divider-${item.id}`}
                                        testID="selected-day-agenda-divider"
                                        style={[
                                            sheetDisclosure
                                                ? styles.sheetEventDivider
                                                : useDailyCards ? styles.selectedDaySectionDivider : styles.selectedDayGroupDivider,
                                            { backgroundColor: colors.border },
                                        ]}
                                    />
                                ) : null,
                                index === nowLineIndex ? renderInlineClock(index > allDayCount, true, index) : null,
                                <Reanimated.View key={`event-${item.id}`}
                                    layout={!item.allDay || savedReflow ? clockLayout : undefined}
                                    entering={item.id === savedInsertionId ? savedAgendaRowEntry : undefined}>
                                    <Animated.View style={entryStyle(index)}>
                                    <ScheduleAgendaCard
                                        item={item}
                                        onOpenRouteSetup={onOpenRouteSetup ? () => onOpenRouteSetup(item.id) : undefined}
                                        groupRow
                                        daily={useDailyCards}
                                        inAgendaSheet={Boolean(sheetDisclosure)}
                                        agendaTimeline={sheetDisclosure && useDailyCards && !item.allDay ? {
                                            above: index > allDayCount || index === nowLineIndex,
                                            below: index < selectedItems.length - 1 || nowLineIndex === selectedItems.length,
                                        } : undefined}
                                        hideAllDayTime={useDailyCards && item.allDay && index > 0}
                                        showMultiDaySummary
                                        cardRef={revealTarget?.id === item.id ? returnFocus.cardRef : undefined}
                                        returnHighlightOpacity={focusTarget?.id === item.id && !reduceEntryMotion ? focusHighlight
                                            : returnHighlight?.id === item.id
                                            ? returnHighlight.opacity
                                            : savedItemId === item.id && !reduceEntryMotion ? savedRowHighlight : undefined}
                                        onPress={restoreFocus => onOpenSchedule(item.id, restoreFocus)}
                                        swipeActions={getScheduleSwipeActions?.(item)}
                                        onLongPress={onRequestScheduleActions
                                            ? () => onRequestScheduleActions(item)
                                            : undefined}
                                    />
                                    </Animated.View>
                                </Reanimated.View>,
                            ]),
                            nowLineIndex === selectedItems.length ? renderInlineClock(true, false, selectedItems.length) : null,
                        ]}
                    </Animated.View>
                )}
                {showFooterBanner && (
                    <View pointerEvents="box-none" style={styles.expandedAgendaFooter}>
                        <ScheduleBannerAd placement="calendar" enabled />
                    </View>
                )}
            </ScrollView>
        </Animated.View>
    );
}

/** 시안과 같은 날짜 섹션 카드로 구성된 월 전체 일정 목록. */
export function MonthAgendaList({
    visibleMonth,
    calendarScope = 'all',
    showCalendarBanner = false,
    items,
    loading,
    error,
    bottomInset,
    onPressRetry,
    onOpenSchedule,
    getScheduleSwipeActions,
    onRequestScheduleActions,
    onOpenRouteSetup,
    onRequestViewMode,
    entryDate,
    entryLayoutTransitionActive = false,
    categoryFilter,
    savedEntry,
    saveReturnVisible = true,
    reduceEntryMotion = true,
    returnHighlight,
    focusTarget,
}: MonthAgendaListProps) {
    const { colors, mode } = useTheme();
    const agendaHandoffTarget = useCalendarYearDateTarget(entryDate, "agenda");
    const { fontScale } = useWindowDimensions();
    const stickyDates = fontScale <= 1.35;
    const compactDateGroups = fontScale <= 1;
    const [localCategoryId, setLocalCategoryId] = useState<string | null>(null);
    const selectedCategoryId = categoryFilter ? categoryFilter.id : localCategoryId;
    const setSelectedCategoryId = categoryFilter?.onChange ?? setLocalCategoryId;
    const [localHandledSavedItem, setLocalHandledSavedItem] = useState<string>();
    const handledSavedItem = categoryFilter ? categoryFilter.handledSavedItem : localHandledSavedItem;
    const setHandledSavedItem = categoryFilter?.onHandleSavedItem ?? setLocalHandledSavedItem;
    const [filterClearedFor, setFilterClearedFor] = useState<string>();
    const revealSavedItem = Boolean(savedEntry && savedEntry.itemId !== handledSavedItem &&
        selectedCategoryId && selectedCategoryId !== savedEntry.categoryId);
    useLayoutEffect(() => {
        if (!savedEntry || savedEntry.itemId === handledSavedItem) return;
        setHandledSavedItem(savedEntry.itemId);
        if (revealSavedItem) {
            setSelectedCategoryId(null);
            setFilterClearedFor(savedEntry.itemId);
        }
    }, [handledSavedItem, revealSavedItem, savedEntry, setHandledSavedItem, setSelectedCategoryId]);
    const monthItems = useMemo(
        () => getVisibleMonthAgendaItems(items, visibleMonth),
        [items, visibleMonth]
    );
    const focusItem = monthItems.find(item => item.id === focusTarget?.id);
    const handledFocusRun = useRef<string | undefined>(undefined);
    const revealFocusedItem = Boolean(focusTarget && focusItem
        && handledFocusRun.current !== focusTarget.run && selectedCategoryId && selectedCategoryId !== focusItem.category?.id);
    useLayoutEffect(() => {
        if (!focusTarget || !focusItem || handledFocusRun.current === focusTarget.run) return;
        handledFocusRun.current = focusTarget.run;
        if (revealFocusedItem) setSelectedCategoryId(null);
    }, [focusItem, focusTarget, revealFocusedItem, setSelectedCategoryId]);
    const categoryOptions = useMemo(
        () => getAgendaCategoryOptions(monthItems),
        [monthItems]
    );
    const activeCategoryId = !revealSavedItem && !revealFocusedItem && selectedCategoryId
        && categoryOptions.some((option) => option.id === selectedCategoryId)
        ? selectedCategoryId
        : null;
    const matchingItems = useMemo(
        () => activeCategoryId
            ? monthItems.filter((item) => item.category?.id === activeCategoryId)
            : monthItems,
        [activeCategoryId, monthItems]
    );
    const insertion = useAgendaSavedInsertion({
        id: savedEntry?.itemId,
        visible: saveReturnVisible,
        ready: !loading && !error && matchingItems.some(item => item.id === savedEntry?.itemId),
        reduceMotion: reduceEntryMotion,
    });
    const filteredItems = useMemo(() => insertion.heldId
        ? matchingItems.filter(item => item.id !== insertion.heldId)
        : matchingItems, [matchingItems, insertion.heldId]);
    const savedLayout = insertion.heldId || insertion.insertingId ? savedAgendaReflow : undefined;
    const { sections, entrySectionDate } = useMemo(() => {
        const monthSections = buildMonthAgendaSections(filteredItems, visibleMonth);
        if (!entryDate || loading || error) {
            return { sections: monthSections, entrySectionDate: undefined };
        }
        if (monthSections.some(section => section.dateKey === entryDate)) {
            return { sections: monthSections, entrySectionDate: entryDate };
        }
        const activeItems = new Set(getSelectedDayAgendaItems(filteredItems, entryDate).map(item => item.id));
        const continuingSection = [...monthSections].reverse().find(section =>
            section.items.some(item => activeItems.has(item.id))
        );
        if (continuingSection) {
            return { sections: monthSections, entrySectionDate: continuingSection.dateKey };
        }
        const emptyEntry = { dateKey: entryDate, header: '', itemCount: 0, items: [] };
        return {
            sections: [...monthSections, emptyEntry].sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
            entrySectionDate: entryDate,
        };
    }, [entryDate, error, filteredItems, loading, visibleMonth]);
    const sectionLayouts = useRef(new Map<string, { y: number; height: number }>());
    const sectionParts = useRef(new Map<string, { top?: number; end?: number; headingHeight?: number }>());
    const visibleAnchor = useRef<AgendaScrollAnchor | undefined>(undefined);
    const [scopePosition, setScopePosition] = useState<{
        scope: CalendarScope;
        month: string;
        entryDate?: string;
        anchor?: AgendaScrollAnchor;
    }>({ scope: calendarScope, month: visibleMonth, entryDate });
    if (scopePosition.scope !== calendarScope || scopePosition.month !== visibleMonth || scopePosition.entryDate !== entryDate) {
        const sameDate = scopePosition.month === visibleMonth && scopePosition.entryDate === entryDate;
        setScopePosition({ scope: calendarScope, month: visibleMonth, entryDate, anchor: sameDate ? visibleAnchor.current : undefined });
    }
    const scopeAnchor = scopePosition.scope === calendarScope ? scopePosition.anchor : undefined;
    const restoreAnchor = !savedEntry && !focusTarget && scopeAnchor && sections.some(section =>
        section.dateKey === scopeAnchor.date && section.items.length > 0
    ) ? scopeAnchor : undefined;
    const positioningDate = restoreAnchor?.date ?? entrySectionDate;
    // A late date may need extra scroll range to align its sticky heading at the top.
    const needsMeasuredEntry = Boolean(savedEntry || restoreAnchor ||
        (stickyDates && positioningDate && positioningDate !== sections[0]?.dateKey));
    const scrollRef = useRef<ScrollView>(null);
    const viewport = useRef({ height: 0, y: 0 });
    const entryLayout = useRef({ viewportHeight: 0, contentHeight: 0, offset: null as number | null });
    const entryFrame = useRef<number | null>(null);
    const entryStarted = useRef(false);
    const verifyEntryOffset = useRef(false);
    const [entryPositioned, setEntryPositioned] = useState(false);
    const [entryEndSpace, setEntryEndSpace] = useState(0);
    useLayoutEffect(() => {
        sectionLayouts.current.clear();
        sectionParts.current.clear();
        visibleAnchor.current = undefined;
        entryLayout.current = { viewportHeight: 0, contentHeight: 0, offset: null };
        entryStarted.current = false;
        verifyEntryOffset.current = false;
        setEntryPositioned(false);
        setEntryEndSpace(0);
        return () => {
            if (entryFrame.current !== null) cancelAnimationFrame(entryFrame.current);
            entryFrame.current = null;
        };
    }, [activeCategoryId, calendarScope, entryDate, positioningDate, stickyDates, visibleMonth]);
    const positionEntry = useCallback(() => {
        if (entryLayoutTransitionActive || entryStarted.current || entryFrame.current !== null ||
            entryLayout.current.offset === null) return;
        entryFrame.current = requestAnimationFrame(() => {
            entryFrame.current = null;
            const { viewportHeight, contentHeight, offset } = entryLayout.current;
            if (offset === null) return;
            if (needsMeasuredEntry) {
                if (!viewportHeight || !contentHeight) return;
                const missingSpace = viewportHeight + offset - contentHeight;
                if (missingSpace > 1) {
                    setEntryEndSpace(Math.ceil(missingSpace));
                    return;
                }
            }
            entryStarted.current = true;
            verifyEntryOffset.current = needsMeasuredEntry && offset > 0;
            scrollRef.current?.scrollTo({ y: offset, animated: false });
            if (positioningDate) visibleAnchor.current = {
                date: positioningDate,
                offsetWithinSection: offset - (sectionLayouts.current.get(positioningDate)?.y ?? offset),
            };
            entryFrame.current = requestAnimationFrame(() => {
                entryFrame.current = null;
                setEntryPositioned(true);
            });
        });
    }, [entryLayoutTransitionActive, needsMeasuredEntry, positioningDate]);
    useLayoutEffect(positionEntry, [positionEntry]);
    const measureSection = (date: string, y: number, height: number) => {
        sectionLayouts.current.set(date, { y, height });
        if (date !== positioningDate) return;
        // A gap above a sticky title exposes the preceding title as a clipped row.
        const anchorOffset = restoreAnchor
            ? Math.min(restoreAnchor.offsetWithinSection, Math.max(0, height - 1))
            : stickyDates ? 0 : -8;
        entryLayout.current.offset = Math.max(0, y + anchorOffset);
        positionEntry();
    };
    const measureStickySection = (date: string, part: 'heading' | 'body', event: LayoutChangeEvent) => {
        const { y, height } = event.nativeEvent.layout;
        const layout = sectionParts.current.get(date) ?? {};
        if (part === 'heading') {
            layout.top = y;
            layout.headingHeight = height;
        } else {
            layout.end = y + height;
        }
        sectionParts.current.set(date, layout);
        if (layout.top !== undefined && layout.end !== undefined) {
            measureSection(date, layout.top, layout.end - layout.top);
        }
    };
    const rememberVisibleDate = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { y } = nativeEvent.contentOffset;
        viewport.current.y = y;
        if (verifyEntryOffset.current && nativeEvent.layoutMeasurement && nativeEvent.contentSize) {
            verifyEntryOffset.current = false;
            const { offset } = entryLayout.current;
            const viewportHeight = nativeEvent.layoutMeasurement.height;
            const contentHeight = nativeEvent.contentSize.height;
            const missingSpace = viewportHeight + (offset ?? 0) - contentHeight;
            // iOS can clamp against the resized native viewport before onLayout reports it.
            if (offset !== null && y < offset - 1 && missingSpace > 1) {
                if (entryFrame.current !== null) cancelAnimationFrame(entryFrame.current);
                entryFrame.current = null;
                entryStarted.current = false;
                entryLayout.current.viewportHeight = viewportHeight;
                entryLayout.current.contentHeight = contentHeight;
                setEntryPositioned(false);
                setEntryEndSpace(space => space + Math.ceil(missingSpace));
                return;
            }
        }
        if (loading || (positioningDate && !entryPositioned)) return;
        let firstVisible: { date: string; top: number } | undefined;
        for (const [date, layout] of sectionLayouts.current) {
            if (layout.y + layout.height <= y + 36) continue;
            if (!firstVisible || layout.y < firstVisible.top) firstVisible = { date, top: layout.y };
        }
        visibleAnchor.current = firstVisible && { date: firstVisible.date, offsetWithinSection: y - firstVisible.top };
    };
    const measureEntryViewport = useCallback((event: LayoutChangeEvent) => {
        viewport.current.height = event.nativeEvent.layout.height;
        entryLayout.current.viewportHeight = event.nativeEvent.layout.height;
        positionEntry();
    }, [positionEntry]);
    const measureEntryContent = useCallback((_width: number, height: number) => {
        entryLayout.current.contentHeight = height;
        positionEntry();
    }, [positionEntry]);
    const positioningEntry = Boolean(positioningDate && !entryPositioned);
    const savedRun = savedEntry && `save-${savedEntry.itemId}`;
    const revealTarget = focusTarget ?? (savedEntry && savedRun ? { id: savedEntry.itemId, run: savedRun } : undefined);
    const revealReady = !positioningEntry && saveReturnVisible && !loading && !error
        && filteredItems.some(item => item.id === revealTarget?.id);
    const focusDate = revealTarget && sections.find(section => section.items.some(item => item.id === revealTarget.id))?.dateKey;
    const getStickyClearance = useCallback(() => stickyDates && focusDate
        ? sectionParts.current.get(focusDate)?.headingHeight ?? styles.sectionHeader.minHeight
        : 0, [focusDate, stickyDates]);
    const returnFocus = useAgendaReturnFocus(revealTarget, revealReady, scrollRef, getStickyClearance,
        insertion.insertingId ? viewport : undefined);
    const entryHighlight = useAgendaEntryHighlight(
        savedEntry?.itemId ?? entrySectionDate,
        entryPositioned && saveReturnVisible && (!savedEntry || returnFocus.positionedRun === savedRun),
        reduceEntryMotion
    );
    const focusHighlight = useAgendaEntryHighlight(focusTarget?.run, revealReady, reduceEntryMotion);
    const loadedOpacity = useLoadedAgendaOpacity(
        loading,
        !error && sections.length > 0 && !entrySectionDate
    );
    const visibleMonthNumber = Number(visibleMonth.slice(5, 7));
    const allCategoriesTitle = "모든 카테고리";
    const selectedCategoryTitle = categoryOptions.find(
        (option) => option.id === activeCategoryId
    )?.title ?? allCategoriesTitle;
    const listIdentity = `${visibleMonth.slice(0, 7)}:${calendarScope}:${entryDate ?? ""}:${positioningDate ?? ""}:${activeCategoryId ?? "all"}:${stickyDates}`;
    const stickyHeaderIndices = stickyDates && !loading && !error
        ? sections.map((_, index) => 2 * index)
        : undefined;
    const showFooterBanner = showCalendarBanner && !positioningEntry && !loading && !error
        && sections.some(section => section.itemCount > 0);
    const footerMinHeight = positioningDate ? entryEndSpace : 0;

    useEffect(() => {
        if (
            !loading && !error && selectedCategoryId
            && !categoryOptions.some((option) => option.id === selectedCategoryId)
        ) {
            setSelectedCategoryId(null);
        }
    }, [categoryOptions, error, loading, selectedCategoryId, setSelectedCategoryId]);

    const selectCategoryOption = useCallback((buttonIndex: number) => {
        if (buttonIndex === categoryOptions.length + 1) return;
        setFilterClearedFor(undefined);
        setSelectedCategoryId(
            buttonIndex === 0
                ? null
                : categoryOptions[buttonIndex - 1]?.id ?? null
        );
    }, [categoryOptions, setSelectedCategoryId]);

    const openCategoryFilter = useCallback(() => {
        const options = [
            allCategoriesTitle,
            ...categoryOptions.map((option) => option.title),
            "취소",
        ];
        const cancelButtonIndex = options.length - 1;

        if (Platform.OS === "ios") {
            ActionSheetIOS.showActionSheetWithOptions(
                {
                    title: "카테고리 선택",
                    options,
                    cancelButtonIndex,
                },
                selectCategoryOption
            );
            return;
        }

        Alert.alert(
            "카테고리 선택",
            undefined,
            options.map((text, index) => ({
                text,
                style: index === cancelButtonIndex ? "cancel" : "default",
                onPress: () => selectCategoryOption(index),
            }))
        );
    }, [categoryOptions, selectCategoryOption]);

    return (
        <View
            style={[
                styles.agendaPanelSurface,
                {
                    backgroundColor: colors.calendarBackground,
                    borderTopColor: colors.border,
                },
            ]}
        >
            <MonthAgendaPanelGestureHandle
                panelKind="list"
                onRequestViewMode={onRequestViewMode}
            />
            <View
                style={[
                    styles.agendaFilterBar,
                    { borderBottomColor: colors.border },
                ]}
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`일정 필터, ${selectedCategoryTitle}`}
                    hitSlop={6}
                    accessibilityHint="표시할 일정 카테고리를 선택합니다"
                    accessibilityState={{ disabled: false }}
                    onPress={openCategoryFilter}
                    style={({ pressed }) => [
                        styles.agendaFilterPill,
                        mode === "dark"
                            ? styles.agendaFilterPillDark
                            : styles.agendaFilterPillLight,
                        {
                            borderColor: colors.border,
                            opacity: pressed ? 0.62 : 1,
                        },
                    ]}
                >
                    <Text
                        maxFontSizeMultiplier={1.5}
                        numberOfLines={1}
                        style={[
                            styles.agendaFilterText,
                            { color: colors.textPrimary },
                        ]}
                    >
                        {selectedCategoryTitle}
                    </Text>
                    <ScheduleIcon name="down" color={colors.textSecondary} />
                </Pressable>
            </View>

            {savedEntry && filterClearedFor === savedEntry.itemId && (
                <Text accessibilityLiveRegion="polite" style={[styles.agendaFilterNotice, { color: colors.textSecondary }]}>
                    저장한 일정이 보이도록 필터를 해제했어요.
                </Text>
            )}

            <Animated.ScrollView
                key={listIdentity}
                ref={scrollRef}
                innerViewRef={returnFocus.contentRef as React.RefObject<View>}
                onLayout={measureEntryViewport}
                onContentSizeChange={measureEntryContent}
                onScroll={rememberVisibleDate}
                onScrollBeginDrag={() => { verifyEntryOffset.current = false; }}
                scrollEventThrottle={16}
                stickyHeaderIndices={stickyHeaderIndices}
                pointerEvents={positioningEntry ? 'none' : 'auto'}
                accessibilityElementsHidden={positioningEntry}
                importantForAccessibility={positioningEntry ? 'no-hide-descendants' : 'auto'}
                style={[
                    styles.scroll,
                    { marginBottom: getFloatingActionBarClearance(bottomInset) },
                    positioningEntry && needsMeasuredEntry ? styles.unpositionedAgenda : { opacity: loadedOpacity },
                ]}
                contentContainerStyle={[
                    styles.monthListContent,
                    stickyDates && styles.stickyMonthListContent,
                    compactDateGroups && styles.compactMonthListContent,
                    styles.floatingBarContentEnd,
                ]}
                showsVerticalScrollIndicator={false}
            >
                {loading || error || sections.length === 0 ? (
                    <AgendaInlineState
                        loading={loading}
                        error={error}
                        emptyText={activeCategoryId
                            ? "선택한 카테고리에 등록된 일정이 없어요"
                            : `${visibleMonthNumber}월에 등록된 일정이 없어요`}
                        onPressRetry={onPressRetry}
                    />
                ) : (
                    sections.flatMap((section, index) => {
                        const labels = getCompactSectionLabels(section.dateKey);
                        const isEntry = section.dateKey === entrySectionDate;
                        const continuedSelection = isEntry && entryDate && entryDate !== section.dateKey
                            ? getCompactSectionLabels(entryDate).dateLabel
                            : undefined;

                        const heading = (
                            <View
                                testID={isEntry ? 'month-agenda-entry-date' : undefined}
                                style={[styles.sectionHeader, { borderBottomColor: colors.border }]}
                            >
                                {isEntry && !savedEntry && !reduceEntryMotion ? (
                                    <Animated.View
                                        pointerEvents="none"
                                        style={[styles.entryHighlight, { backgroundColor: colors.selectedDayBg, opacity: entryHighlight }]}
                                    />
                                ) : null}
                                <View style={styles.sectionHeading}>
                                    <Text
                                        ref={isEntry ? agendaHandoffTarget : undefined}
                                        accessibilityRole="header"
                                        maxFontSizeMultiplier={1.6}
                                        style={[
                                            styles.sectionTitle,
                                            { color: colors.textPrimary },
                                        ]}
                                    >
                                        {labels.dateLabel}
                                    </Text>
                                    <Text
                                        maxFontSizeMultiplier={1.6}
                                        style={[
                                            styles.sectionWeekday,
                                            { color: colors.textSecondary },
                                        ]}
                                    >
                                        {labels.weekdayLabel}
                                    </Text>
                                    {continuedSelection ? (
                                        <Text
                                            maxFontSizeMultiplier={1.6}
                                            style={[styles.continuedSelection, { color: mode === 'dark' ? '#9ABEFF' : '#1959DB' }]}
                                        >
                                            {`선택한 날 ${continuedSelection}`}
                                        </Text>
                                    ) : null}
                                </View>
                                <Text
                                    maxFontSizeMultiplier={1.6}
                                    style={[
                                        styles.sectionCount,
                                        { color: colors.textSecondary },
                                    ]}
                                >
                                    {section.itemCount}개의 일정
                                </Text>
                            </View>
                        );
                        const body = section.itemCount === 0 ? (
                            <Text style={[styles.emptyDayMessage, { color: colors.textSecondary }]}>
                                {activeCategoryId ? "이 카테고리의 일정이 없어요" : "등록된 일정이 없어요"}
                            </Text>
                        ) : (
                            <View
                                testID="month-agenda-group"
                                style={styles.selectedDayGroup}
                            >
                                {section.items.map((item, index) => (
                                  <Reanimated.View key={item.id} layout={section.dateKey === entryDate ? savedLayout : undefined}
                                    entering={item.id === insertion.insertingId ? savedAgendaRowEntry : undefined}>
                                    {index > 0 ? (
                                        <View
                                            testID="month-agenda-divider"
                                            style={[styles.selectedDayGroupDivider, { backgroundColor: colors.border }]}
                                        />
                                    ) : null}
                                    <ScheduleAgendaCard
                                        item={item}
                                        onOpenRouteSetup={onOpenRouteSetup ? () => onOpenRouteSetup(item.id) : undefined}
                                        compact
                                        groupRow
                                        showMultiDaySummary
                                        cardRef={revealTarget?.id === item.id ? returnFocus.cardRef : undefined}
                                        returnHighlightOpacity={focusTarget?.id === item.id && !reduceEntryMotion ? focusHighlight
                                            : returnHighlight?.id === item.id
                                            ? returnHighlight.opacity
                                            : savedEntry?.itemId === item.id && !reduceEntryMotion ? entryHighlight : undefined}
                                        onPress={restoreFocus => onOpenSchedule(item.id, restoreFocus)}
                                        swipeActions={getScheduleSwipeActions?.(item)}
                                        onLongPress={onRequestScheduleActions
                                            ? () => onRequestScheduleActions(item)
                                            : undefined}
                                    />
                                  </Reanimated.View>
                                ))}
                            </View>
                        );
                        if (stickyDates) {
                            return [
                                <View key={section.dateKey + ':heading'}
                                    onLayout={event => measureStickySection(section.dateKey, 'heading', event)}
                                    style={[styles.stickySectionHeader, {
                                        backgroundColor: colors.calendarBackground,
                                        borderBottomColor: colors.border,
                                    }]}>
                                    {heading}
                                </View>,
                                <View key={section.dateKey + ':body'}
                                    testID={`month-agenda-body-${section.dateKey}`}
                                    style={[
                                        styles.stickySectionBody,
                                        compactDateGroups && styles.compactSectionBody,
                                        index < sections.length - 1 && (
                                            compactDateGroups ? styles.compactSectionSpacing : styles.stickySectionSpacing
                                        ),
                                    ]}
                                    onLayout={event => measureStickySection(section.dateKey, 'body', event)}>
                                    {body}
                                </View>,
                            ];
                        }
                        return [
                            <View key={section.dateKey} style={styles.section}
                                onLayout={event => measureSection(section.dateKey, event.nativeEvent.layout.y, event.nativeEvent.layout.height)}>
                                {heading}
                                {body}
                            </View>,
                        ];
                    })
                )}
                {showFooterBanner || footerMinHeight > 0 ? (
                    <View pointerEvents="box-none" style={{ minHeight: footerMinHeight }}>
                        {showFooterBanner && <ScheduleBannerAd placement="calendar" enabled />}
                    </View>
                ) : null}
            </Animated.ScrollView>
        </View>
    );
}
