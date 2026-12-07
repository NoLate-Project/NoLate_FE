import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import ArrivalLeadControl from "../ArrivalLeadControl";
import { useTheme } from "../../../theme/ThemeContext";
import { DEPARTURE_TIME_LABEL } from "../../departureAlarmInputs";
import { formatRouteClock, formatRouteDuration, isOdsayTimetableRouteInfo, roundRouteArrivalMinute } from "../../routeInfo";
import type { NotificationSettingsCardProps } from "./NotificationSettingsCard.types";
import { getNotificationRouteTiming } from "./notificationSettingsPalette";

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
    const accent = mode === "dark" ? "#9FC8FF" : "#185ACC";
    const stacked = fontScale > 1.15 || width < 375;
    const single = !departure || !arrival;
    const summary = Boolean(departure && onArrivalLeadChange && !expanded);
    const minutes = savedAlarmEstimate ? savedAlarmEstimate.travelMinutes : travelMinutes ?? routeInfo?.totalDurationMinutes;
    const duration = expanded && minutes && minutes > 0 ? `이동 약 ${formatRouteDuration(minutes)}` : undefined;

    function toggleEditor() {
        setExpanded(!expanded);
        onEditorToggle?.(!expanded);
    }

    if (timeline && departure && targetText && onArrivalLeadChange) {
        const departureClock = relativeClock(departure, startAt);
        const split = stacked || departure.toDateString() !== startAt.toDateString();
        return (
            <View testID="schedule-travel-times" style={[styles.plan, { backgroundColor: colors.surface2 }]}>
                <View style={styles.planRow}>
                    <View style={[styles.planBody, split && styles.split]}>
                        {timeline.date}
                        <View style={[styles.clocks, stacked && styles.split]}>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`예상 출발 ${departureClock}`}
                                accessibilityValue={{ text: `도착 목표 ${targetText}` }}
                                accessibilityHint="도착 목표와 여유시간을 조절해요."
                                accessibilityState={{ expanded, disabled: !!arrivalDisabled }}
                                disabled={arrivalDisabled}
                                onPress={toggleEditor}
                                style={({ pressed }) => [styles.departure, pressed && styles.pressed]}
                            >
                                <Text style={[styles.time, styles.departureClock, { color: accent }]}>{departureClock}</Text>
                                <Text style={[styles.label, { color: accent }]}>출발</Text>
                            </Pressable>
                            <Ionicons accessible={false} name={stacked ? "arrow-down-outline" : "arrow-forward-outline"} size={15} color={muted} />
                            {timeline.start}
                        </View>
                    </View>
                    {timeline.disclosure}
                </View>
                {expanded && (
                    <View style={styles.planDetails}>
                        <View style={styles.facts}>
                            <Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.textPrimary }]}>
                                {`도착 목표 ${targetText}`}
                            </Text>
                            {duration && <Text style={[styles.label, { color: muted }]}>{duration}</Text>}
                        </View>
                        {etaText && <Text style={[styles.label, { color: muted }]}>{`${etaText} 도착 예정`}</Text>}
                        {timeline.endLabel && <Text style={[styles.label, { color: muted }]}>{timeline.endLabel}</Text>}
                        <Text style={[styles.label, { color: muted }]}>이 일정의 여유시간</Text>
                        <ArrivalLeadControl minutes={arrivalLeadMinutes} onChange={onArrivalLeadChange}
                            disabled={arrivalDisabled} variant="preview" />
                    </View>
                )}
            </View>
        );
    }

    function column(label: string, time: string, color: string) {
        return (
            <View accessible accessibilityLabel={`${label} ${time}`} style={[styles.column, single && styles.single, summary && styles.primary]}>
                <Text style={[styles.label, { color: muted }]}>{label}</Text>
                <Text style={[styles.time, { color }]}>{time}</Text>
            </View>
        );
    }
    return (
        <>
            {children}
            <View testID="schedule-travel-times" style={[styles.section, summary && styles.summary]}>
                <View style={[styles.row, stacked && styles.stacked]}>
                    {departure && column(DEPARTURE_TIME_LABEL, relativeClock(departure, startAt), accent)}
                    {!summary && !single && !stacked && !duration && (
                        <Ionicons accessible={false} name="arrow-forward-outline" size={16} color={muted} />
                    )}
                    {duration && <Text style={[styles.duration, { color: muted }]}>{duration}</Text>}
                    {targetText && onArrivalLeadChange ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`도착 목표 ${targetText}`}
                            accessibilityLiveRegion="polite"
                            accessibilityHint="이 일정의 시작 전 여유시간을 조절해요."
                            accessibilityState={{ expanded, disabled: !!arrivalDisabled }}
                            disabled={arrivalDisabled}
                            onPress={toggleEditor}
                            style={({ pressed }) => [styles.column, styles.target, single && styles.single, pressed && styles.pressed]}
                        >
                            <View style={styles.targetLabel}>
                                <Text style={[styles.label, { color: muted }]}>도착 목표</Text>
                                <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={15} color={muted} />
                            </View>
                            {!summary && <Text style={[styles.time, { color: colors.textPrimary }]}>{targetText}</Text>}
                        </Pressable>
                    ) : arrival && column(targetText ? "도착 목표" : "도착 예정", arrival, colors.textPrimary)}
                </View>
                {!summary && targetText && etaText && (
                    <Text style={[styles.label, { color: muted }]}>{`${etaText} 도착 예정`}</Text>
                )}
                {expanded && targetText && onArrivalLeadChange && (
                    <View style={styles.editor}>
                        <Text style={[styles.label, { color: muted }]}>이 일정의 여유시간</Text>
                        <ArrivalLeadControl minutes={arrivalLeadMinutes} onChange={onArrivalLeadChange} disabled={arrivalDisabled}
                            variant={tinted ? "preview" : "schedule"} />
                    </View>
                )}
            </View>
        </>
    );
}

const styles = StyleSheet.create({
    plan: { borderRadius: 14, paddingLeft: 8, paddingVertical: 6 },
    planRow: { flexDirection: "row", alignItems: "center" },
    planBody: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-around", flexWrap: "wrap", columnGap: 2 },
    clocks: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, flexShrink: 1 },
    split: { flexDirection: "column", alignItems: "flex-start", flexWrap: "nowrap" },
    departure: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 4, alignContent: "center", flexShrink: 1, flexWrap: "wrap" },
    departureClock: { fontSize: 16 },
    planDetails: { gap: 8, paddingTop: 4, paddingBottom: 6, paddingLeft: 4, paddingRight: 12 },
    facts: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    section: { paddingVertical: 12, paddingHorizontal: 12, gap: 6 },
    summary: { paddingVertical: 4 },
    primary: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 8 },
    duration: { flexShrink: 1, fontSize: 13, fontWeight: "400", textAlign: "center" },
    target: { minHeight: 44, justifyContent: "center" },
    targetLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
    pressed: { opacity: 0.58 },
    editor: { gap: 8, paddingTop: 6 },
    row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    stacked: { flexDirection: "column", alignItems: "stretch", gap: 8 },
    column: { minWidth: 0, flexShrink: 1, gap: 4 },
    single: { flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
    label: { fontSize: 14, fontWeight: "500" },
    time: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
