import { typography } from "../../../theme/typography";
import React, { useEffect, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

import { useTheme } from "../../../theme/ThemeContext";
import ThemeModeSwitch, { type OutlinedSelectionColors } from "../../../theme/ThemeModeSwitch";
import { quickCalendarVisibility, setQuickCalendarVisibility } from "../../quickScheduleResume";
import { CALENDAR_VIEW_OPTIONS, type CalendarViewMode, type CalendarViewModePreference } from "./viewMode";

export type CalendarLayoutSetting = {
    value: CalendarViewMode;
    onChange: (value: CalendarViewModePreference) => void;
};

type Props = {
    firstDay: 0 | 1;
    onChangeFirstDay: (firstDay: 0 | 1) => void;
    largeText: boolean;
    reduceMotionEnabled: boolean;
    outlinedSelection?: OutlinedSelectionColors;
    calendarLayout?: CalendarLayoutSetting;
};

const weekStarts = [
    { value: 0, label: "일요일" },
    { value: 1, label: "월요일" },
] as const;

const settingsEntry = FadeIn.duration(160).reduceMotion(ReduceMotion.System);

function QuickCalendarLockSetting() {
    const { colors } = useTheme();
    const [visible, setVisible] = useState<boolean>();
    const [updating, setUpdating] = useState(false);
    const [error, setError] = useState<string>();

    useEffect(() => {
        let mounted = true;
        const refresh = () => {
            void quickCalendarVisibility().then(active => {
                if (mounted) setVisible(active);
            }).catch(() => undefined);
        };
        refresh();
        const listener = AppState.addEventListener("change", state => {
            if (state === "active") refresh();
        });
        return () => {
            mounted = false;
            listener.remove();
        };
    }, []);

    if (visible === undefined) return null;

    const toggle = async (enabled: boolean) => {
        setError(undefined);
        setUpdating(true);
        try {
            setVisible(await setQuickCalendarVisibility(enabled));
        } catch (failure) {
            const disabled = (failure as { code?: string } | undefined)?.code === "quick_calendar_disabled";
            setError(disabled ? "iPhone 설정에서 실시간 현황을 허용해 주세요" : "달력을 표시할 수 없어요. 다시 시도해 주세요.");
        } finally {
            setUpdating(false);
        }
    };

    const action = visible ? "끄기" : "켜기";

    return (
        <View style={[styles.lockRow, { borderTopColor: colors.border }]}>
            <View style={styles.lockCopy}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>잠금 화면 달력</Text>
                <Text accessibilityLiveRegion="polite" style={[styles.lockHint, { color: colors.textSecondary }]}>
                    {error ?? "최대 8시간 표시"}
                </Text>
            </View>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`잠금 화면 달력 ${action}`}
                accessibilityState={{ disabled: updating, busy: updating }}
                disabled={updating}
                onPress={() => void toggle(!visible)}
                style={({ pressed }) => [
                    styles.lockAction,
                    { backgroundColor: visible ? colors.surface2 : colors.selectedDayBg },
                    (pressed || updating) && styles.pressed,
                ]}
            >
                <Text style={[styles.optionLabel, { color: visible ? colors.textPrimary : colors.selectedDayText }]}>
                    {action}
                </Text>
            </Pressable>
        </View>
    );
}

export default function CalendarViewSettings({
    firstDay,
    onChangeFirstDay,
    largeText,
    reduceMotionEnabled,
    outlinedSelection,
    calendarLayout,
}: Props) {
    const { colors } = useTheme();
    const sections = [
        ...(calendarLayout ? [{
            label: "캘린더 보기",
            options: CALENDAR_VIEW_OPTIONS.map(option => ({
                label: option.label,
                accessibilityLabel: option.label,
                selected: option.value === calendarLayout.value,
                onPress: () => calendarLayout.onChange(option.value),
            })),
        }] : []),
        {
            label: "주 시작 요일",
            options: weekStarts.map(option => ({
                label: option.label,
                accessibilityLabel: `한 주의 시작 ${option.label}`,
                selected: option.value === firstDay,
                onPress: () => onChangeFirstDay(option.value),
            })),
        },
    ];

    return (
        <ScrollView contentContainerStyle={styles.content}>
            <Animated.View entering={reduceMotionEnabled ? undefined : settingsEntry} style={styles.sections}>
                {sections.map(section => (
                    <View key={section.label} style={styles.section}>
                        <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={[styles.label, { color: colors.textPrimary }]}>
                            {section.label}
                        </Text>
                        <View accessibilityRole="radiogroup" accessibilityLabel={section.label} style={[
                            styles.segment,
                            outlinedSelection ? styles.outlinedSegment : { backgroundColor: colors.surface2, borderColor: colors.border },
                        ]}>
                            {section.options.map(({ label, accessibilityLabel, selected, onPress }) => {
                                const labelColor = outlinedSelection
                                    ? selected ? outlinedSelection.color : colors.textPrimary
                                    : selected ? colors.selectedDayText : colors.textSecondary;
                                return (
                                    <Pressable
                                        key={label}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected }}
                                        accessibilityLabel={accessibilityLabel}
                                        onPress={onPress}
                                        style={({ pressed }) => [
                                            styles.option,
                                            outlinedSelection
                                                ? [styles.outlinedOption, {
                                                    backgroundColor: selected ? outlinedSelection.backgroundColor : colors.surface2,
                                                    borderColor: selected ? outlinedSelection.borderColor : colors.border,
                                                }]
                                                : selected && { backgroundColor: colors.selectedDayBg },
                                            pressed && styles.pressed,
                                        ]}
                                    >
                                        <Text maxFontSizeMultiplier={2} style={[styles.optionLabel, { color: labelColor }]}>
                                            {label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                    </View>
                ))}
                <View style={[styles.section, !outlinedSelection && styles.divider, { borderTopColor: colors.border }]}>
                    <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={[styles.label, { color: colors.textPrimary }]}>
                        화면 테마
                    </Text>
                    <ThemeModeSwitch stacked={largeText} outlinedSelection={outlinedSelection} />
                </View>
                {!largeText && <QuickCalendarLockSetting />}
            </Animated.View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: { paddingBottom: 8 },
    sections: { gap: 18 },
    section: { gap: 8 },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16 },
    label: typography.value,
    lockRow: {
        minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12,
        borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12,
    },
    lockCopy: { flex: 1, gap: 4 },
    lockHint: { fontSize: 13 },
    lockAction: { minWidth: 64, minHeight: 44, justifyContent: "center", borderRadius: 12, paddingHorizontal: 12 },
    segment: {
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 16,
        flexDirection: "row",
        padding: 3,
        gap: 3,
    },
    outlinedSegment: { minHeight: 48, borderWidth: 0, padding: 0, gap: 6 },
    option: {
        minHeight: 44,
        minWidth: 0,
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 13,
        paddingVertical: 7,
        paddingHorizontal: 4,
    },
    optionLabel: { fontSize: 14, fontWeight: "600", textAlign: "center" },
    outlinedOption: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
    pressed: { opacity: 0.62 },
});
