import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { buildPlainScheduleDetailPresentation } from "../../plainScheduleDetailPresentation";
import type { ScheduleItem } from "../../types";

export type SharedScheduleFacts = {
    dateTime?: string;
    location?: string;
};

export function getSharedScheduleFacts(item: ScheduleItem): SharedScheduleFacts {
    const { dateLabel, timeRangeLabel } = buildPlainScheduleDetailPresentation(item);
    return {
        dateTime: [dateLabel, timeRangeLabel].filter(Boolean).join(" · "),
        location: item.locationName?.trim() || item.destination?.name?.trim(),
    };
}

export function SharedScheduleSummary({ title, facts, headingRef }: {
    title: string;
    facts?: SharedScheduleFacts;
    headingRef?: React.Ref<Text>;
}) {
    const { colors } = useTheme();
    return (
        <View testID="shared-schedule-summary" style={styles.summary}>
            <Text ref={headingRef} accessibilityRole="header" accessibilityLiveRegion="polite"
                lineBreakStrategyIOS="hangul-word" style={[styles.title, { color: colors.textPrimary }]}>
                {title}
            </Text>
            {facts?.dateTime ? <View style={styles.fact}>
                <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} accessible={false} />
                <Text style={[styles.value, { color: colors.textSecondary }]}>{facts.dateTime}</Text>
            </View> : null}
            {facts?.location ? <View style={styles.fact}>
                <Ionicons name="location-outline" size={16} color={colors.textSecondary} accessible={false} />
                <Text style={[styles.value, { color: colors.textSecondary }]}>{facts.location}</Text>
            </View> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    summary: { flexShrink: 1, minWidth: 0, gap: 5 },
    title: { fontSize: 22, lineHeight: 28, fontWeight: "700", marginBottom: 3 },
    fact: { flexDirection: "row", alignItems: "flex-start", gap: 7 },
    value: { flexShrink: 1, fontSize: 14, lineHeight: 19, fontWeight: "500" },
});
