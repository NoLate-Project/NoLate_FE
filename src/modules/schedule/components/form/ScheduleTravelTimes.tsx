import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import ArrivalLeadControl from "../ArrivalLeadControl";
import { useTheme } from "../../../theme/ThemeContext";
import { DEPARTURE_TIME_LABEL } from "../../departureAlarmInputs";
import { formatRouteClock, isOdsayTimetableRouteInfo, roundRouteArrivalMinute } from "../../routeInfo";
import type { NotificationSettingsCardProps } from "./NotificationSettingsCard.types";
import { getNotificationRouteTiming } from "./notificationSettingsPalette";

type Props = Pick<NotificationSettingsCardProps,
    "startAt" | "routeInfo" | "arrivalLeadMinutes" | "routePlannedArrivalAt" | "savedAlarmEstimate" | "editingStart" | "onArrivalLeadChange"> & {
    onEditorToggle?: (open: boolean) => void;
};

function relativeClock(date: Date, start: Date) {
    if (date.toDateString() === start.toDateString()) return formatRouteClock(date);
    return `${date < start ? "전날" : "다음 날"} ${formatRouteClock(date)}`;
}

/** 이동 시각은 알림을 꺼도 유지한다. 저장된 예상 시각은 원래 일정과 일치할 때만 쓴다. */
export default function ScheduleTravelTimes({
    startAt, routeInfo, arrivalLeadMinutes = 0, routePlannedArrivalAt, savedAlarmEstimate, editingStart, onArrivalLeadChange, onEditorToggle,
}: Props) {
    const { colors, mode } = useTheme();
    const { fontScale, width } = useWindowDimensions();
    const [expanded, setExpanded] = useState(false);
    useEffect(() => {
        if (editingStart) setExpanded(false);
    }, [editingStart]);
    if (!startAt || !Number.isFinite(startAt.getTime())) return null;
    const target = new Date(startAt.getTime() - arrivalLeadMinutes * 60_000);
    const { recommendedDepartureAt: departure, arrivalAt } = getNotificationRouteTiming(
        routeInfo, savedAlarmEstimate ? startAt : target, routePlannedArrivalAt, savedAlarmEstimate,
    );
    const eta = isOdsayTimetableRouteInfo(routeInfo) ? roundRouteArrivalMinute(arrivalAt) : arrivalAt;
    // Keep the edit action reachable even when this event overrides the calendar with zero minutes.
    const targetText = editingStart ? undefined : arrivalLeadMinutes > 0
        ? relativeClock(target, startAt) : onArrivalLeadChange ? "시작 시각" : undefined;
    const etaText = departure && eta && relativeClock(eta, startAt) !== relativeClock(target, startAt)
        ? relativeClock(eta, startAt) : undefined;
    const arrival = targetText ?? etaText;
    if (!departure && !arrival) return null;
    const muted = mode === "dark" ? "#AEAEB2" : colors.textSecondary;
    const accent = mode === "dark" ? "#9FC8FF" : "#185ACC";
    const stacked = fontScale > 1.15 || width < 375;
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
        <View testID="schedule-travel-times" style={styles.section}>
            <View style={[styles.row, stacked && styles.stacked]}>
                {departure && column(DEPARTURE_TIME_LABEL, relativeClock(departure, startAt), accent)}
                {!single && !stacked && <Ionicons accessible={false} name="arrow-forward-outline" size={16} color={muted} />}
                {targetText && onArrivalLeadChange ? (
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`도착 목표 ${targetText}`}
                        accessibilityHint="이 일정에만 적용할 일찍 도착 시간을 조절해요"
                        accessibilityState={{ expanded }}
                        onPress={() => {
                            setExpanded(!expanded);
                            onEditorToggle?.(!expanded);
                        }}
                        style={({ pressed }) => [styles.column, styles.target, single && styles.single, pressed && styles.pressed]}
                    >
                        <View style={styles.targetLabel}>
                            <Text style={[styles.label, { color: muted }]}>도착 목표</Text>
                            <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "pencil-outline"} size={15} color={muted} />
                        </View>
                        <Text style={[styles.time, { color: colors.textPrimary }]}>{targetText}</Text>
                    </Pressable>
                ) : arrival && column(targetText ? "도착 목표" : "도착 예정", arrival, colors.textPrimary)}
            </View>
            {targetText && etaText && (
                <Text style={[styles.label, { color: muted }]}>{`${etaText} 도착 예정`}</Text>
            )}
            {expanded && targetText && onArrivalLeadChange && (
                <View style={styles.editor}>
                    <View style={styles.editorHeader}>
                        <Text style={[styles.editorTitle, { color: colors.textPrimary }]}>일찍 도착</Text>
                        <Text style={[styles.label, { color: muted }]}>이 일정에만 적용</Text>
                    </View>
                    <ArrivalLeadControl minutes={arrivalLeadMinutes} onChange={onArrivalLeadChange} />
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    section: { paddingVertical: 12, paddingHorizontal: 12, gap: 6 },
    target: { minHeight: 44, justifyContent: "center" },
    targetLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
    pressed: { opacity: 0.58 },
    editor: { gap: 8, paddingTop: 6 },
    editorHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
    editorTitle: { fontSize: 15, fontWeight: "600" },
    row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    stacked: { flexDirection: "column", alignItems: "stretch", gap: 8 },
    column: { minWidth: 0, flexShrink: 1, gap: 4 },
    single: { flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
    label: { fontSize: 14, fontWeight: "500" },
    time: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
