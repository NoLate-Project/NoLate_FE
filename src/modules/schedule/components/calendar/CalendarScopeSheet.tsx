import { typography } from "../../../theme/typography";
import { actions } from "../../../theme/actions";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
    AccessibilityInfo,
    findNodeHandle,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ScheduleCalendar, ScheduleCalendarRole } from "../../../../api/scheduleCalendars";
import type { CalendarScope } from "../../calendarScope";
import { useTheme } from "../../../theme/ThemeContext";
import CalendarGlassSurface from "./CalendarGlassSurface";
import type { ScheduleCategory } from "../../types";
import CategoryLoadErrorBanner from "../form/CategoryLoadErrorBanner";
import CategoryArrivalSettings from "./CategoryArrivalSettings";
import CalendarViewSettings, { type CalendarLayoutSetting } from "./CalendarViewSettings";

type Props = {
    visible: boolean;
    calendars: ScheduleCalendar[];
    categories: ScheduleCategory[];
    categoryLoading?: boolean;
    categoryError?: string | null;
    onRetryCategories?: () => void;
    value: CalendarScope;
    onChange: (scope: CalendarScope) => void;
    onShareCalendar: (calendar: ScheduleCalendar) => void;
    shareContent?: React.ReactNode;
    onCloseShare?: () => void;
    firstDay: 0 | 1;
    onChangeFirstDay: (firstDay: 0 | 1) => void;
    calendarLayout?: CalendarLayoutSetting;
    onClose: () => void;
    reduceMotionEnabled?: boolean;
};

type CalendarSettingsTarget = { id: number | null };
type FocusTarget = "settings" | "arrival" | number | `gear:${CalendarScope}`;

type CalendarOption = {
    key: CalendarScope;
    title: string;
    subtitle: string;
    color?: string;
    icon?: React.ComponentProps<typeof Ionicons>["name"];
    calendar?: ScheduleCalendar;
};

function roleLabel(role: ScheduleCalendarRole) {
    if (role === "OWNER") return "소유자";
    if (role === "CO_OWNER") return "공동 소유자";
    if (role === "EDITOR") return "편집 가능";
    return "보기 전용";
}

function buildOptions(calendars: ScheduleCalendar[]): CalendarOption[] {
    return [
        {
            key: "all",
            title: "전체 일정",
            subtitle: "모든 캘린더 일정",
            icon: "layers-outline",
        },
        {
            key: "personal",
            title: "개인 일정",
            subtitle: "개인 캘린더 일정",
            icon: "person-outline",
        },
        ...calendars.map((calendar) => ({
            key: calendar.id,
            title: calendar.title,
            subtitle: `${roleLabel(calendar.myRole)} · ${calendar.memberCount}명`,
            color: calendar.color,
            calendar,
        })),
    ];
}

const scopePanelEntry = FadeIn.duration(220).reduceMotion(ReduceMotion.System);
const scopeBodyEntry = FadeIn.duration(160).reduceMotion(ReduceMotion.System);

export default function CalendarScopeSheet({
    visible,
    calendars,
    categories,
    categoryLoading,
    categoryError,
    onRetryCategories,
    value,
    onChange,
    onShareCalendar,
    shareContent,
    onCloseShare,
    firstDay,
    onChangeFirstDay,
    calendarLayout,
    onClose,
    reduceMotionEnabled = false,
}: Props) {
    const insets = useSafeAreaInsets();
    const { colors, mode } = useTheme();
    const { fontScale } = useWindowDimensions();
    const largeText = fontScale > 1.35;
    const selectionAccent = actions[mode].accent;
    const selectionSurface = actions[mode].selected;
    const selectionBorder = mode === "dark" ? "#638FC8" : "#6C98ED";
    const options = buildOptions(calendars);
    const [page, setPage] = useState<"view" | "arrival" | CalendarSettingsTarget>();
    const settingsOpen = page !== undefined;
    const targetCalendar = typeof page === "object" ? page : undefined;
    const settingsTitle = targetCalendar ? "카테고리별 도착 여유시간" : page === "arrival" ? "도착 여유시간" : "보기 설정";
    const gearButtons = useRef(new Map<FocusTarget, View>());
    const arrivalButton = useRef<View>(null);
    const scopeScrollY = useRef(0);
    const scopeOffset = useRef({ x: 0, y: 0 });
    const settingsButton = useRef<View>(null);
    const shareButtons = useRef(new Map<number, View>());
    const returnFocus = useRef<FocusTarget | undefined>(undefined);
    const showingShare = Boolean(shareContent);
    const optionsVisible = visible && !settingsOpen && !showingShare;

    useEffect(() => {
        if (!visible) {
            setPage(undefined);
            scopeScrollY.current = 0;
            scopeOffset.current = { x: 0, y: 0 };
            returnFocus.current = undefined;
        }
    }, [visible]);

    useEffect(() => {
        if (!optionsVisible || returnFocus.current === undefined) return;
        const task = requestAnimationFrame(() => {
            const id = returnFocus.current;
            const target = id === "arrival" ? arrivalButton.current : id === "settings" ? settingsButton.current
                : typeof id === "number" ? shareButtons.current.get(id) : id ? gearButtons.current.get(id) : null;
            const handle = findNodeHandle(target ?? null);
            if (handle != null) AccessibilityInfo.setAccessibilityFocus(handle);
            returnFocus.current = undefined;
        });
        return () => cancelAnimationFrame(task);
    }, [optionsVisible]);

    const rememberPosition = (target: FocusTarget) => {
        scopeOffset.current = { x: 0, y: Math.max(0, scopeScrollY.current) };
        returnFocus.current = target;
    };

    const selectOption = (scope: CalendarScope) => {
        onChange(scope);
        onClose();
    };

    const openShare = (calendar: ScheduleCalendar) => {
        rememberPosition(calendar.id);
        onShareCalendar(calendar);
    };

    const openSettings = () => {
        rememberPosition("settings");
        setPage("view");
    };

    const goBack = () => {
        if (showingShare) onCloseShare?.();
        else if (settingsOpen) setPage(undefined);
        else onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="none"
            onRequestClose={goBack}
            accessibilityViewIsModal
        >
            <View style={styles.backdrop}>
                <Pressable
                    accessible={false}
                    style={StyleSheet.absoluteFill}
                    onPress={showingShare ? onCloseShare : onClose}
                />
                <Animated.View entering={reduceMotionEnabled ? undefined : scopePanelEntry}
                    style={[styles.sheetHitArea, showingShare && styles.shareHitArea]}>
                    {showingShare ? shareContent : (
                    <CalendarGlassSurface
                        variant="card"
                        tone="solidCard"
                        style={[
                            styles.sheet,
                            {
                                backgroundColor: colors.background,
                                borderColor: colors.border,
                                paddingBottom: Math.max(insets.bottom, 12) + 10,
                            },
                        ]}
                    >
                        <View style={[styles.handle, { backgroundColor: colors.border }]} />
                        <View style={styles.heading}>
                            {settingsOpen ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="캘린더 선택으로 돌아가기"
                                    onPress={goBack}
                                    style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.55 : 1 }]}
                                >
                                    <Ionicons accessible={false} name="chevron-back-outline" size={24} color={colors.textPrimary} />
                                </Pressable>
                            ) : null}
                            <View style={styles.headingCopy}>
                                <Text accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={2} lineBreakStrategyIOS="hangul-word" style={[styles.title, { color: colors.textPrimary }]}>
                                    {settingsOpen ? settingsTitle : largeText ? "캘린더 선택" : "표시할 캘린더"}
                                </Text>
                            </View>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={settingsOpen ? `${settingsTitle}과 캘린더 선택 닫기` : "캘린더 선택 닫기"}
                                onPress={onClose}
                                style={({ pressed }) => [styles.closeButton, { opacity: pressed ? 0.55 : 1 }]}
                            >
                                <Ionicons accessible={false} name="close-outline" size={23} color={colors.textPrimary} />
                            </Pressable>
                        </View>

                        {page === "arrival" || targetCalendar ? (
                            <CategoryArrivalSettings calendars={calendars} categories={categories} scope={targetCalendar?.id}
                                categoryStatus={categoryError && onRetryCategories ? (
                                    <CategoryLoadErrorBanner onRetry={onRetryCategories} retrying={categoryLoading} />
                                ) : categoryLoading && !categories.length ? (
                                    <Text style={{ color: colors.textSecondary }}>카테고리를 불러오는 중이에요.</Text>
                                ) : null}
                            />
                        ) : settingsOpen ? (
                            <CalendarViewSettings
                                firstDay={firstDay}
                                onChangeFirstDay={onChangeFirstDay}
                                calendarLayout={calendarLayout}
                                largeText={largeText}
                                reduceMotionEnabled={reduceMotionEnabled}
                                outlinedSelection={largeText ? undefined : {
                                    backgroundColor: selectionSurface,
                                    borderColor: selectionBorder,
                                    color: selectionAccent,
                                }}
                            />
                        ) : (
                            <Animated.View entering={reduceMotionEnabled ? undefined : scopeBodyEntry} style={styles.selectionBody}>
                                <ScrollView
                                    contentContainerStyle={styles.options}
                                    contentOffset={scopeOffset.current}
                                    onScroll={({ nativeEvent }) => { scopeScrollY.current = nativeEvent.contentOffset.y; }}
                                    scrollEventThrottle={16}
                                >
                                    {options.map((option, index) => {
                                        const selected = value === option.key;
                                        const gearKey = `gear:${option.key}` as const;
                                        return (
                                            <React.Fragment key={String(option.key)}>
                                            {index === 2 ? (
                                                <Text accessibilityRole="header" style={[
                                                    styles.groupTitle,
                                                    !largeText && styles.groupTitleSeparated,
                                                    { color: colors.textSecondary, borderTopColor: colors.border },
                                                ]}>
                                                    공유 캘린더
                                                </Text>
                                            ) : null}
                                            <View
                                                style={[
                                                    styles.option,
                                                    largeText && styles.optionLarge,
                                                    selected && !largeText && styles.selectedOption,
                                                    {
                                                        backgroundColor: selected ? (largeText ? colors.surface2 : selectionSurface) : "transparent",
                                                        borderColor: largeText
                                                            ? (selected ? colors.textPrimary : colors.border)
                                                            : (selected ? selectionBorder : "transparent"),
                                                    },
                                                ]}
                                            >
                                                <Pressable
                                                    accessibilityRole="radio"
                                                    accessibilityLabel={`${option.title} 보기`}
                                                    accessibilityHint={option.subtitle}
                                                    accessibilityState={{ selected }}
                                                    onPress={() => selectOption(option.key)}
                                                    style={({ pressed }) => [
                                                        styles.optionSelection,
                                                        { opacity: pressed ? 0.62 : 1 },
                                                    ]}
                                                >
                                                    <View
                                                        style={[
                                                            styles.optionIcon,
                                                            { backgroundColor: colors.surface2 },
                                                        ]}
                                                    >
                                                        {option.color ? (
                                                            <View style={[styles.colorDot, { backgroundColor: option.color }]} />
                                                        ) : (
                                                            <Ionicons
                                                                name={option.icon ?? "calendar-outline"}
                                                                size={20}
                                                                color={colors.textSecondary}
                                                            />
                                                        )}
                                                    </View>
                                                    <View style={styles.optionCopy}>
                                                        <Text
                                                            numberOfLines={largeText ? undefined : option.calendar ? 2 : 1}
                                                            maxFontSizeMultiplier={2.5}
                                                            lineBreakStrategyIOS="hangul-word"
                                                            style={[styles.optionTitle, { color: colors.textPrimary }]}
                                                        >
                                                            {option.title}
                                                        </Text>
                                                        <Text
                                                            numberOfLines={largeText ? undefined : 2}
                                                            maxFontSizeMultiplier={2}
                                                            lineBreakStrategyIOS="hangul-word"
                                                            style={[styles.optionSubtitle, { color: colors.textSecondary }]}
                                                        >
                                                            {option.subtitle}
                                                        </Text>
                                                    </View>
                                                    <View style={styles.checkHost}>
                                                        {selected ? (
                                                            <Ionicons name="checkmark-circle-outline" size={largeText ? 24 : 20}
                                                                color={largeText ? colors.textPrimary : selectionAccent} />
                                                        ) : null}
                                                    </View>
                                                </Pressable>
                                                {(option.calendar?.myRole === "OWNER" || option.calendar?.myRole === "CO_OWNER") ? (
                                                    <Pressable
                                                        ref={node => {
                                                            const id = option.calendar!.id;
                                                            if (node) shareButtons.current.set(id, node);
                                                            else shareButtons.current.delete(id);
                                                        }}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`${option.title} 공유하기`}
                                                        onPress={() => openShare(option.calendar!)}
                                                        style={({ pressed }) => [
                                                            styles.shareButton,
                                                            largeText && styles.shareButtonLarge,
                                                            {
                                                                borderLeftColor: largeText ? colors.border : "transparent",
                                                                borderTopColor: colors.border,
                                                                opacity: pressed ? 0.58 : 1,
                                                            },
                                                        ]}
                                                    >
                                                        <Ionicons name="share-social-outline" size={17} color={largeText ? colors.textPrimary : selectionAccent} />
                                                        <Text maxFontSizeMultiplier={2} style={[styles.shareButtonText, { color: largeText ? colors.textPrimary : selectionAccent }]}>공유하기</Text>
                                                    </Pressable>
                                                ) : null}
                                                {option.key !== "all" && option.calendar?.myRole !== "VIEWER" && (
                                                    <Pressable
                                                        ref={node => {
                                                            if (node) gearButtons.current.set(gearKey, node);
                                                            else gearButtons.current.delete(gearKey);
                                                        }}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`${option.title} 설정`}
                                                        accessibilityHint="카테고리별로 새 일정의 도착 여유시간을 설정해요."
                                                        onPress={() => {
                                                            rememberPosition(gearKey);
                                                            setPage({ id: option.calendar?.id ?? null });
                                                        }}
                                                        style={({ pressed }) => [
                                                            styles.gear, largeText && styles.gearLarge,
                                                            { borderTopColor: colors.border, opacity: pressed ? 0.55 : 1 },
                                                        ]}
                                                    >
                                                        <Ionicons accessible={false} name="settings-outline" size={21} color={colors.textSecondary} />
                                                        {largeText && <Text style={[styles.actionText, { color: colors.textPrimary }]}>설정</Text>}
                                                    </Pressable>
                                                )}
                                            </View>
                                            </React.Fragment>
                                        );
                                    })}
                                </ScrollView>

                                <View style={[styles.actions, !largeText && styles.inlineActions, { borderTopColor: colors.border }]}>
                                    <Pressable
                                        ref={settingsButton}
                                        accessibilityRole="button"
                                        accessibilityLabel="캘린더 보기 설정"
                                        onPress={openSettings}
                                        style={({ pressed }) => [
                                            styles.action, !largeText && styles.inlineAction,
                                            { backgroundColor: colors.surface2, opacity: pressed ? 0.62 : 1 },
                                        ]}
                                    >
                                        <Ionicons name="options-outline" size={19} color={colors.textPrimary} />
                                        <Text maxFontSizeMultiplier={1.5} style={[styles.actionText, { color: colors.textPrimary }]}>보기 설정</Text>
                                    </Pressable>
                                    <Pressable ref={arrivalButton} accessibilityRole="button" accessibilityLabel="도착 여유시간"
                                        accessibilityHint="앱 기본값과 카테고리별 도착 여유시간을 설정합니다."
                                        onPress={() => { rememberPosition("arrival"); setPage("arrival"); }}
                                        style={({ pressed }) => [styles.action, !largeText && styles.inlineAction,
                                            { backgroundColor: colors.surface2, opacity: pressed ? 0.62 : 1 }]}>
                                        <Ionicons accessible={false} name="time-outline" size={19} color={colors.textPrimary} />
                                        <Text maxFontSizeMultiplier={1.5} style={[styles.actionText, { color: colors.textPrimary }]}>도착 여유시간</Text>
                                    </Pressable>
                                </View>
                            </Animated.View>
                        )}
                    </CalendarGlassSurface>
                    )}
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        justifyContent: "flex-end",
        backgroundColor: "rgba(0,0,0,0.48)",
    },
    sheetHitArea: {
        maxHeight: "86%",
        flexShrink: 1,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        overflow: "hidden",
    },
    shareHitArea: { height: "86%" },
    sheet: {
        maxHeight: "100%",
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 18,
        paddingTop: 9,
    },
    handle: {
        width: 44,
        height: 5,
        alignSelf: "center",
        borderRadius: 3,
        marginBottom: 12,
    },
    heading: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 14,
    },
    headingCopy: {
        flex: 1,
        minWidth: 0,
    },
    title: {
        ...typography.sheetTitle,
        letterSpacing: -0.6,
    },
    closeButton: {
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    backButton: {
        width: 44,
        height: 44,
        marginLeft: -8,
        alignItems: "center",
        justifyContent: "center",
    },
    selectionBody: { flexShrink: 1 },
    groupTitle: { marginTop: 8, marginBottom: 1, fontSize: 13, fontWeight: "700" },
    groupTitleSeparated: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 9, paddingHorizontal: 4 },
    options: {
        gap: 7,
        paddingBottom: 12,
    },
    option: {
        minHeight: 66,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 18,
        flexDirection: "row",
        alignItems: "center",
        overflow: "hidden",
    },
    selectedOption: {
        borderWidth: 1,
    },
    optionSelection: {
        minHeight: 64,
        flex: 1,
        minWidth: 0,
        paddingHorizontal: 12,
        paddingVertical: 9,
        flexDirection: "row",
        alignItems: "center",
    },
    optionLarge: {
        flexDirection: "column",
        alignItems: "stretch",
    },
    optionIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    colorDot: {
        width: 14,
        height: 14,
        borderRadius: 7,
    },
    optionCopy: {
        flex: 1,
        minWidth: 0,
        marginLeft: 12,
        gap: 3,
    },
    optionTitle: typography.value,
    optionSubtitle: {
        fontSize: 12,
        fontWeight: "600",
    },
    checkHost: {
        width: 28,
        alignItems: "flex-end",
    },
    gear: { minHeight: 48, minWidth: 48, alignItems: "center", justifyContent: "center" },
    gearLarge: { flexDirection: "row", gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8 },
    shareButton: {
        width: 72,
        alignSelf: "stretch",
        borderLeftWidth: StyleSheet.hairlineWidth,
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
    },
    shareButtonText: {
        fontSize: 11,
        fontWeight: "600",
    },
    shareButtonLarge: {
        width: undefined,
        minHeight: 44,
        borderLeftWidth: 0,
        borderTopWidth: StyleSheet.hairlineWidth,
        flexDirection: "row",
        gap: 8,
        padding: 8,
    },
    inlineActions: { flexDirection: "row" },
    inlineAction: { flex: 1 },
    actions: {
        gap: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        paddingTop: 12,
    },
    action: {
        minHeight: 48,
        paddingVertical: 6,
        borderRadius: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
    },
    actionText: {
        ...typography.control,
        flexShrink: 1,
    },
});
