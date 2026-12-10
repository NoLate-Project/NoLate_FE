import type { ReactNode, RefObject } from "react";
import { typography } from "../../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import type { ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { useScheduleFormGroup } from "./ScheduleFormGroup";
import { useTheme } from "../../../theme/ThemeContext";

/** 모달 안에서는 제목을 가리지 않고, 두 선택값이 모두 들어갈 때만 나란히 배치한다. */
export function stackScheduleFields(width: number, fontScale: number, calendar?: string, category?: string) {
    if (!calendar || !category || fontScale > 1.05) return true;
    const valueWidth = (value: string) => Array.from(value).reduce((total, ch) => total + (ch === " " ? 5 : 16), 0);
    return width < 96 + 2 * (96 + Math.max(valueWidth(calendar), valueWidth(category) + 10)) * fontScale;
}

export function ScheduleCategoryField({ title, color, expanded, disabled, onPress, stacked, rotation, prefix, triggerRef }: {
    title?: string;
    color?: string | null;
    expanded: boolean;
    disabled: boolean;
    onPress: () => void;
    stacked: boolean;
    rotation: Animated.AnimatedInterpolation<string>;
    prefix: string;
    triggerRef?: RefObject<View | null>;
}) {
    const { colors, mode } = useTheme();
    const { accent, muted } = useScheduleFormGroup();
    const labelColor = mode === "light" ? "#565D69" : muted;
    return (
        <Pressable
            ref={triggerRef}
            testID={`${prefix}-category-trigger`}
            accessibilityRole="button"
            accessibilityLabel={`카테고리 선택, 현재 ${title ?? "없음"}`}
            accessibilityState={{ expanded, disabled }}
            disabled={disabled}
            onPress={onPress}
            style={({ pressed }) => [styles.trigger, styles.category, stacked && styles.fullCategory, pressed && styles.pressed]}
        >
            <Text style={[styles.label, !stacked && styles.pairedLabel, { color: labelColor }]}>카테고리</Text>
            <View accessible={false} style={[styles.pairedDot, { backgroundColor: color ?? colors.textDisabled }]} />
            <Text numberOfLines={stacked ? undefined : 1} lineBreakStrategyIOS="hangul-word"
                style={[styles.value, styles.pairedValue, { color: colors.textPrimary }]}>{title ?? "선택"}</Text>
            {!disabled && <Animated.View testID={`${prefix}-category-chevron`} style={{ transform: [{ rotate: rotation }] }}>
                <Ionicons accessible={false} name="chevron-down-outline" size={13} color={expanded ? accent : muted} />
            </Animated.View>}
        </Pressable>
    );
}

type Props = {
    calendars: ScheduleCalendar[];
    value: number | null;
    loading?: boolean;
    error?: string | null;
    locked?: boolean;
    directShare?: boolean;
    expanded: boolean;
    onExpandedChange: (open: boolean) => void;
    optionWidth?: number;
    onChange: (calendarId: number | null) => void;
    onRetry?: () => void;
    onManageCalendars?: () => void;
    categoryField?: ReactNode;
    stacked?: boolean;
};

/**
 * 수정 중에는 현재 캘린더만 표시하고 누르면 쓰기 가능한 캘린더를 펼친다.
 * 서버가 이동을 허용한 소유자와 공동 소유자만 캘린더를 바꿀 수 있다.
 */
export default function ScheduleCalendarSelectBox({
    calendars,
    value,
    loading = false,
    error,
    locked = false,
    directShare = false,
    expanded,
    onExpandedChange,
    optionWidth,
    onChange,
    onRetry,
    onManageCalendars,
    categoryField,
    stacked = false,
}: Props) {
    const { colors, mode } = useTheme();
    const paired = categoryField != null;
    const { muted, accent } = useScheduleFormGroup();
    const labelColor = paired && mode === "light" ? "#565D69" : muted;
    const selectedCalendar = calendars.find((calendar) => calendar.id === value);
    const currentTitle = directShare ? "공유받은 카테고리" : value === null
        ? "개인 일정"
        : selectedCalendar?.title ?? "현재 공유 캘린더";
    const currentColor = selectedCalendar?.color ?? colors.textSecondary;

    return (
        <View style={styles.root}>
            <View style={[styles.header, stacked && styles.stacked]}>
                <Pressable
                    testID={locked ? "schedule-calendar-assignment-locked" : undefined}
                    accessibilityRole="button"
                    accessibilityLabel={locked ? `${currentTitle}, 소유자와 공동 소유자만 이동 가능` : "저장할 캘린더"}
                    accessibilityValue={{ text: currentTitle }}
                    accessibilityState={{ expanded: !locked && expanded, disabled: locked, busy: loading }}
                    disabled={locked}
                    onPress={() => onExpandedChange(!expanded)}
                    style={({ pressed }) => [styles.trigger, paired && styles.paired,
                        stacked && styles.stackedTrigger, pressed && styles.pressed]}
                >
                    <Text style={[styles.label, paired && !stacked && styles.pairedLabel, { color: labelColor }]}>캘린더</Text>
                    <View style={[styles.dot, paired && styles.pairedDot, { backgroundColor: currentColor }]} />
                    <Text numberOfLines={optionWidth || stacked ? undefined : 1} style={[styles.value, paired && styles.pairedValue, { color: colors.textPrimary }]}>{currentTitle}</Text>
                    {!(paired && locked) && <Ionicons accessible={false}
                        name={locked ? "lock-closed-outline" : expanded ? "chevron-up-outline" : "chevron-down-outline"}
                        size={paired ? 13 : 16} color={muted} />}
                </Pressable>
                {paired && !stacked && <>
                    <View style={[styles.vertical, { backgroundColor: colors.border }]} />
                    {categoryField}
                </>}
                {!paired && onManageCalendars ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="공유 캘린더 관리"
                        onPress={onManageCalendars}
                        style={({ pressed }) => [styles.manageButton, { opacity: pressed ? 0.55 : 1 }]}
                    >
                        <Ionicons accessible={false} name="settings-outline" size={18} color={muted} />
                    </Pressable>
                ) : null}
            </View>

            {expanded && !locked && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.optionRow}
                    keyboardShouldPersistTaps="handled">
                    {[{ id: null, title: "개인 일정", color: colors.textSecondary }, ...calendars].map(calendar => (
                        <CalendarOption
                            key={calendar.id ?? "personal"}
                            title={calendar.title}
                            color={calendar.color}
                            selected={calendar.id === value}
                            accent={accent}
                            optionWidth={optionWidth}
                            onPress={() => {
                                onChange(calendar.id);
                                onExpandedChange(false);
                            }}
                        />
                    ))}
                </ScrollView>
            )}

            {paired && expanded && !locked && onManageCalendars && (
                <Pressable accessibilityRole="button" accessibilityLabel="공유 캘린더 관리" onPress={onManageCalendars}
                    style={({ pressed }) => [styles.manageRow, pressed && styles.pressed]}>
                    <Ionicons name="settings-outline" size={17} color={accent} accessible={false} />
                    <Text style={[typography.control, { color: accent }]}>공유 캘린더 관리</Text>
                </Pressable>
            )}
            {!locked && !loading && error ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="공유 캘린더 다시 불러오기"
                    onPress={onRetry}
                    disabled={!onRetry}
                    style={styles.retryRow}
                >
                    <Text style={[styles.hint, { color: muted }]}>{error}</Text>
                    {onRetry ? <Text style={[styles.retryText, { color: accent }]}>다시 시도</Text> : null}
                </Pressable>
            ) : null}
            {paired && stacked && <>
                <View style={[styles.horizontal, expanded && styles.afterOptions, { backgroundColor: colors.border }]} />
                {categoryField}
            </>}
        </View>
    );
}

function CalendarOption({
    title,
    color,
    selected,
    accent,
    optionWidth,
    onPress,
}: {
    title: string;
    color: string;
    selected: boolean;
    accent: string;
    optionWidth?: number;
    onPress: () => void;
}) {
    const { colors } = useTheme();

    return (
        <Pressable
            accessibilityRole="radio"
            accessibilityLabel={`${title} 캘린더 선택`}
            accessibilityState={{ selected }}
            onPress={onPress}
            style={({ pressed }) => [
                styles.option,
                optionWidth !== undefined && [styles.optionLarge, { maxWidth: optionWidth }],
                {
                    borderColor: selected ? accent : colors.border,
                    backgroundColor: selected ? `${accent}14` : colors.surface2,
                    opacity: pressed ? 0.7 : 1,
                },
            ]}
        >
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text
                numberOfLines={optionWidth === undefined ? 1 : undefined}
                lineBreakStrategyIOS="hangul-word"
                style={[styles.optionText, optionWidth !== undefined && styles.optionTextLarge, { color: colors.textPrimary }]}
            >
                {title}
            </Text>
            {selected ? <Ionicons name="checkmark-outline" size={15} color={accent} /> : null}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    root: {
        paddingVertical: 4,
    },
    header: {
        minHeight: 24,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    category: { flex: 1.05, gap: 6, marginLeft: 12, minHeight: 48 },
    fullCategory: { flex: 0, marginLeft: 0, paddingVertical: 7 },
    paired: { flex: 0.95, gap: 6, marginRight: 12, minHeight: 48 },
    pairedValue: { fontSize: 16, letterSpacing: -0.3 },
    pairedLabel: { marginRight: 2 },
    pairedDot: { width: 10, height: 10, borderRadius: 5 },
    stacked: { flexDirection: "column", alignItems: "stretch" },
    stackedTrigger: { flex: 0, marginRight: 0, paddingVertical: 7 },
    horizontal: { height: StyleSheet.hairlineWidth },
    afterOptions: { marginTop: 8 },
    vertical: { width: StyleSheet.hairlineWidth, height: 22 },
    manageRow: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 7 },
    trigger: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 },
    pressed: { opacity: 0.6 },
    label: { ...typography.label, marginRight: "auto" },
    value: { ...typography.value, flexShrink: 1 },
    manageButton: { marginRight: -11, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    optionRow: {
        gap: 7,
        paddingVertical: 2,
        paddingRight: 6,
    },
    option: {
        minHeight: 44,
        maxWidth: 176,
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    optionLarge: {
        height: "auto",
        minHeight: 44,
        paddingVertical: 6,
    },
    optionText: {
        ...typography.control,
        maxWidth: 124,
    },
    optionTextLarge: {
        maxWidth: undefined,
        flexShrink: 1,
    },
    hint: {
        marginTop: 4,
        fontSize: 11,
        fontWeight: "600",
    },
    retryRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    retryText: {
        marginTop: 4,
        fontSize: 11,
        fontWeight: "700",
    },
});
