import { typography } from "../../../theme/typography";
import { actions } from "../../../theme/actions";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import ArrivalLeadControl from "../ArrivalLeadControl";
import { useTheme } from "../../../theme/ThemeContext";
import { DEPARTURE_TIME_LABEL } from "../../departureAlarmInputs";
import { formatRouteClock, formatRouteDuration, isOdsayTimetableRouteInfo, roundRouteArrivalMinute } from "../../routeInfo";
import type { NotificationSettingsCardProps } from "./NotificationSettingsCard.types";
import { getNotificationRouteTiming, getNotificationSettingsPalette } from "./notificationSettingsPalette";

export type ScheduleTravelTimeProps = Pick<NotificationSettingsCardProps,
    "startAt" | "routeInfo" | "arrivalLeadMinutes" | "routePlannedArrivalAt" | "savedAlarmEstimate" |
    "dateTimePickerOpen" | "onArrivalLeadChange" | "travelMinutes" | "arrivalDisabled"> & {
    onEditorToggle?: (open: boolean) => void;
    timeline?: {
        date: React.ReactNode;
        start: React.ReactNode;
        disclosure?: React.ReactNode;
        endLabel?: string;
    };
    children?: React.ReactNode;
    tinted?: boolean;
};

function relativeClock(date: Date, start: Date) {
    if (date.toDateString() === start.toDateString()) return formatRouteClock(date);
    return `${date < start ? "전날" : "다음 날"} ${formatRouteClock(date)}`;
}

/** 이동 시각은 알림을 꺼도 유지한다. 저장된 예상 시각은 원래 일정과 일치할 때만 쓴다. */
export default function ScheduleTravelTimes({
    startAt, routeInfo, arrivalLeadMinutes = 0, routePlannedArrivalAt, savedAlarmEstimate, dateTimePickerOpen, onArrivalLeadChange, onEditorToggle, tinted,
    travelMinutes, arrivalDisabled, timeline, children,
}: ScheduleTravelTimeProps) {
    const { colors, mode } = useTheme();
    const { fontScale, width } = useWindowDimensions();
    const [expanded, setExpanded] = useState(false);
    useEffect(() => {
        if (dateTimePickerOpen) setExpanded(false);
    }, [dateTimePickerOpen]);
    if (!startAt || !Number.isFinite(startAt.getTime())) return <>{children}</>;
    const target = new Date(startAt.getTime() - arrivalLeadMinutes * 60_000);
    const { recommendedDepartureAt: departure, arrivalAt } = getNotificationRouteTiming(
        routeInfo, savedAlarmEstimate ? startAt : target, routePlannedArrivalAt, savedAlarmEstimate,
    );
    const eta = isOdsayTimetableRouteInfo(routeInfo) ? roundRouteArrivalMinute(arrivalAt) : arrivalAt;
    // Keep the edit action reachable even when this event overrides its category with zero minutes.
    const targetText = arrivalLeadMinutes > 0
        ? relativeClock(target, startAt) : onArrivalLeadChange ? "시작 시각" : undefined;
    const etaText = departure && eta && relativeClock(eta, startAt) !== relativeClock(target, startAt)
        ? relativeClock(eta, startAt) : undefined;
    const arrival = targetText ?? etaText;
    if (!departure && !arrival) return <>{children}</>;
    const muted = mode === "dark" ? "#AEAEB2" : colors.textSecondary;
    const accent = actions[mode].accent;
    const stacked = fontScale > 1.15 || width < 375;
    const departureClock = departure && relativeClock(departure, startAt);
    const minutes = savedAlarmEstimate ? savedAlarmEstimate.travelMinutes : travelMinutes ?? routeInfo?.totalDurationMinutes;
    const duration = minutes && minutes > 0 ? `이동 약 ${formatRouteDuration(minutes)}` : undefined;

    function toggleEditor() {
        setExpanded(!expanded);
        onEditorToggle?.(!expanded);
    }

    if (targetText && onArrivalLeadChange) {
        const plan = departureClock ? timeline : undefined;
        const { selectedBackground } = getNotificationSettingsPalette({ dark: mode === "dark", surface: colors.surface });
        const toggleProps = {
            accessibilityValue: { text: `도착 목표 ${targetText}` },
            accessibilityHint: "이 일정에 얼마나 일찍 도착할지 정해요.",
            accessibilityState: { expanded, disabled: !!arrivalDisabled },
            disabled: arrivalDisabled,
            onPress: toggleEditor,
        };
        const targetLabel = (
            <Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.textPrimary }]}>
                {`도착 목표 ${targetText}`}
            </Text>
        );
        return (
            <>
                {!plan && children}
                <View testID="schedule-travel-times" style={plan ? [styles.plan, { backgroundColor: colors.surface2 }] : styles.editableSection}>
                    <View style={styles.planRow}>
                        {plan ? (
                            <View style={styles.dateGroup}>
                                {plan.date}
                                {plan.disclosure}
                            </View>
                        ) : departureClock ? (
                            <View accessible accessibilityLabel={`${DEPARTURE_TIME_LABEL} ${departureClock}`} style={styles.primary}>
                                <Text style={[styles.label, { color: muted }]}>{DEPARTURE_TIME_LABEL}</Text>
                                <Text style={[styles.time, { color: accent }]}>{departureClock}</Text>
                            </View>
                        ) : targetLabel}
                        <Pressable
                            {...toggleProps}
                            accessibilityRole="button"
                            accessibilityLabel="미리 도착"
                            style={({ pressed }) => [styles.toggle, (pressed || arrivalDisabled) && styles.pressed]}
                        >
                            <View style={[styles.toggleBody, { backgroundColor: selectedBackground }]}>
                                <Text style={[styles.toggleLabel, { color: accent }]}>미리 도착</Text>
                                <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={15} color={accent} />
                            </View>
                        </Pressable>
                    </View>
                    {plan && (
                        <View style={[styles.clocks, stacked && styles.split]}>
                            <Pressable
                                {...toggleProps}
                                accessibilityRole="button"
                                accessibilityLabel={`예상 출발 ${departureClock}`}
                                style={({ pressed }) => [styles.departure, pressed && styles.pressed]}
                            >
                                <Text style={[styles.time, styles.departureClock, { color: accent }]}>{departureClock}</Text>
                                <Text style={[styles.label, { color: accent }]}>출발</Text>
                            </Pressable>
                            <Ionicons accessible={false} name={stacked ? "arrow-down-outline" : "arrow-forward-outline"} size={15} color={muted} />
                            {plan.start}
                        </View>
                    )}
                    {expanded && (
                        <View style={[styles.planDetails, { borderTopColor: colors.inputBorder }]}>
                            {(departureClock || duration) && (
                                <View style={styles.facts}>
                                    {departureClock && targetLabel}
                                    {duration && <Text style={[styles.label, { color: muted }]}>{duration}</Text>}
                                </View>
                            )}
                            {etaText && <Text style={[styles.label, { color: muted }]}>{`${etaText} 도착 예정`}</Text>}
                            {plan?.endLabel && <Text style={[styles.label, { color: muted }]}>{plan.endLabel}</Text>}
                            <ArrivalLeadControl minutes={arrivalLeadMinutes} onChange={onArrivalLeadChange}
                                disabled={arrivalDisabled} variant={plan || tinted ? "preview" : "schedule"} />
                        </View>
                    )}
                </View>
            </>
        );
    }

    const single = !departure || !arrival;
    function column(label: string, time: string, color: string) {
        return (
            <View accessible accessibilityLabel={`${label} ${time}`} style={[styles.column, single && styles.single]}>
                <Text style={[styles.label, { color: muted }]}>{label}</Text>
                <Text style={[styles.time, { color }]}>{time}</Text>
            </View>
        );
    }
    return (
        <>
            {children}
            <View testID="schedule-travel-times" style={styles.section}>
                <View style={[styles.row, stacked && styles.stacked]}>
                    {departureClock && column(DEPARTURE_TIME_LABEL, departureClock, accent)}
                    {!single && !stacked && <Ionicons accessible={false} name="arrow-forward-outline" size={16} color={muted} />}
                    {arrival && column(targetText ? "도착 목표" : "도착 예정", arrival, colors.textPrimary)}
                </View>
                {targetText && etaText && (
                    <Text style={[styles.label, { color: muted }]}>{`${etaText} 도착 예정`}</Text>
                )}
            </View>
        </>
    );
}

const styles = StyleSheet.create({
    plan: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 },
    planRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", columnGap: 4 },
    dateGroup: { flexDirection: "row", alignItems: "center" },
    toggle: { minHeight: 44, justifyContent: "center" },
    toggleBody: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, minHeight: 32, borderRadius: 10 },
    toggleLabel: { fontSize: 14, fontWeight: "600" },
    clocks: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
    split: { flexDirection: "column", alignItems: "flex-start", gap: 0 },
    departure: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 4, alignContent: "center", flexShrink: 1, flexWrap: "wrap" },
    departureClock: { fontSize: 16 },
    planDetails: { gap: 10, paddingTop: 12, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth },
    facts: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    editableSection: { paddingVertical: 4, paddingHorizontal: 12 },
    section: { paddingVertical: 12, paddingHorizontal: 12, gap: 6 },
    primary: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 8 },
    pressed: { opacity: 0.58 },
    row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    stacked: { flexDirection: "column", alignItems: "stretch", gap: 8 },
    column: { minWidth: 0, flexShrink: 1, gap: 4 },
    single: { flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
    label: typography.label,
    time: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
