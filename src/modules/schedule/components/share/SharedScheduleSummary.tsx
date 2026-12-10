import { typography } from "../../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { buildPlainScheduleDetailPresentation } from "../../plainScheduleDetailPresentation";
import { scheduleSummaryHours } from "../../scheduleFormDate";
import type { ScheduleItem } from "../../types";

export type SharedScheduleFacts = {
    dateTime?: string;
    fullDateTime?: string;
    location?: string;
};

export function getSharedScheduleFacts(item: ScheduleItem): SharedScheduleFacts {
    const { dateLabel, timeRangeLabel } = buildPlainScheduleDetailPresentation(item, "short");
    const fullDateTime = [dateLabel, timeRangeLabel].filter(Boolean).join(" · ");
    const start = new Date(item.startAt);
    const end = new Date(item.endAt);
    const showEnd = item.hasEndTime !== false && end > start;
    // 공유받는 사람은 자신의 경로를 정한다. 여기에는 일정의 실제 일시만 쓴다.
    let dateTime = fullDateTime;
    if (!item.allDay && Number.isFinite(start.getTime()) && (!showEnd || start.toDateString() === end.toDateString())) {
        const day = start.getFullYear() === new Date().getFullYear()
            ? dateLabel.replace(/^\d+년 /, "") : dateLabel;
        const hours = scheduleSummaryHours(start, showEnd ? end : undefined);
        dateTime = `${day} · ${hours.start}${hours.end ? `–${hours.end}` : ""}`;
    }
    return {
        dateTime,
        fullDateTime,
        location: item.locationName?.trim() || item.destination?.name?.trim(),
    };
}

export function SharedScheduleSummary({ title, facts, headingRef }: {
    title: string;
    facts?: SharedScheduleFacts;
    headingRef?: React.Ref<Text>;
}) {
    const { colors, mode } = useTheme();
    const muted = mode === "dark" ? "#AEAEB2" : "#595961";
    return (
        <View testID="shared-schedule-summary" style={styles.summary}>
            <Text ref={headingRef} accessibilityRole="header" accessibilityLiveRegion="polite"
                lineBreakStrategyIOS="hangul-word" style={[styles.title, { color: colors.textPrimary }]}>
                {title}
            </Text>
            {facts?.dateTime ? <View style={styles.fact}>
                <Ionicons name="calendar-outline" size={16} color={muted} accessible={false} />
                <Text accessibilityLabel={facts.fullDateTime} style={[styles.value, { color: muted }]}>{facts.dateTime}</Text>
            </View> : null}
            {facts?.location ? <View style={styles.fact}>
                <Ionicons name="location-outline" size={16} color={muted} accessible={false} />
                <Text style={[styles.value, { color: muted }]}>{facts.location}</Text>
            </View> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    summary: { flexShrink: 1, minWidth: 0, gap: 5 },
    title: { ...typography.heading, marginBottom: 2 },
    fact: { flexDirection: "row", alignItems: "flex-start", gap: 7 },
    value: { ...typography.label, flexShrink: 1 },
});
