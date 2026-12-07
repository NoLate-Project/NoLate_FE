import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import type { ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { useTheme } from "../../../theme/ThemeContext";

type Props = {
    calendars: ScheduleCalendar[];
    value: number | null;
    loading?: boolean;
    error?: string | null;
    locked?: boolean;
    optionWidth?: number;
    onChange: (calendarId: number | null) => void;
    onRetry?: () => void;
    onManageCalendars?: () => void;
};

function contentModeLabel(calendar: ScheduleCalendar) {
    return calendar.defaultContentMode === "SCHEDULE_AND_TRAVEL"
        ? "멤버별 경로"
        : "일정만 공유";
}

/**
 * 수정 중에는 현재 캘린더만 표시하고 누르면 쓰기 가능한 캘린더를 펼친다.
 * 소유자가 아닌 멤버에게는 캘린더 이동을 허용하지 않는다.
 */
export default function ScheduleCalendarSelectBox({
    calendars,
    value,
    loading = false,
    error,
    locked = false,
    optionWidth,
    onChange,
    onRetry,
    onManageCalendars,
}: Props) {
    const { colors, mode } = useTheme();
    const [expanded, setExpanded] = useState(false);
    const accent = mode === "dark" ? "#8BB7FF" : "#2F80FF";
    const selectedCalendar = calendars.find((calendar) => calendar.id === value);
    const currentTitle = value === null
        ? "개인 일정"
        : selectedCalendar?.title ?? "현재 공유 캘린더";
    const currentColor = selectedCalendar?.color ?? colors.textSecondary;

    return (
        <View style={styles.root}>
            <View style={styles.header}>
                <Pressable
                    testID={locked ? "schedule-calendar-assignment-locked" : undefined}
                    accessibilityRole="button"
                    accessibilityLabel={locked ? `${currentTitle}, 일정 소유자만 캘린더 변경 가능` : "저장할 캘린더"}
                    accessibilityValue={{ text: currentTitle }}
                    accessibilityState={{ expanded: !locked && expanded, disabled: locked }}
                    disabled={locked}
                    onPress={() => setExpanded(open => !open)}
                    style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
                >
                    <Text style={[styles.label, { color: colors.textSecondary }]}>캘린더</Text>
                    <View style={[styles.dot, { backgroundColor: currentColor }]} />
                    <Text numberOfLines={optionWidth ? undefined : 1} style={[styles.value, { color: colors.textPrimary }]}>{currentTitle}</Text>
                    <Ionicons accessible={false} name={locked ? "lock-closed-outline" : expanded ? "chevron-up-outline" : "chevron-down-outline"}
                        size={16} color={colors.textSecondary} />
                </Pressable>
                {onManageCalendars ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="공유 캘린더 관리"
                        onPress={onManageCalendars}
                        style={({ pressed }) => [styles.manageButton, { opacity: pressed ? 0.55 : 1 }]}
                    >
                        <Ionicons name="settings-outline" size={18} color={colors.textSecondary} />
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
                                setExpanded(false);
                            }}
                        />
                    ))}
                </ScrollView>
            )}

            {locked ? (
                <Text style={[styles.hint, { color: colors.textSecondary }]}>이 일정의 소유자만 캘린더를 변경할 수 있어요.</Text>
            ) : loading ? (
                <Text style={[styles.hint, { color: colors.textSecondary }]}>공유 캘린더를 불러오는 중...</Text>
            ) : error ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="공유 캘린더 다시 불러오기"
                    onPress={onRetry}
                    disabled={!onRetry}
                    style={styles.retryRow}
                >
                    <Text style={[styles.hint, { color: colors.textSecondary }]}>{error}</Text>
                    {onRetry ? <Text style={[styles.retryText, { color: accent }]}>다시 시도</Text> : null}
                </Pressable>
            ) : selectedCalendar ? (
                <Text style={[styles.hint, { color: colors.textSecondary }]}>이 캘린더는 {contentModeLabel(selectedCalendar)}로 공유돼요.</Text>
            ) : null}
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
        marginBottom: 10,
    },
    header: {
        minHeight: 24,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    trigger: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 },
    pressed: { opacity: 0.6 },
    label: { fontSize: 14, fontWeight: "500", marginRight: "auto" },
    value: { fontSize: 15, fontWeight: "600", flexShrink: 1 },
    manageButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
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
        maxWidth: 124,
        fontSize: 12,
        fontWeight: "700",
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
