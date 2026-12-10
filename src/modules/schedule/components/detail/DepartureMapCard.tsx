import { typography } from "../../../theme/typography";
import { actionFill, actions, buttonStyles } from "../../../theme/actions";
import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { DEPARTURE_TIME_LABEL } from "../../departureAlarmInputs";
import { formatRouteDuration } from "../../routeInfo";
import type { ExternalMapRoute } from "../../externalMapRoute";

export type DepartureMapSummary = {
    mode: ExternalMapRoute["mode"];
    origin: string;
    destination: string;
    notificationLabel: string;
    minutes?: number | null;
    departure?: string;
    actualDeparture?: string;
    arrivalTarget?: string;
    day?: string;
};

export default function DepartureMapCard({ summary, actionLabel, children, onOpen }: {
    summary: DepartureMapSummary;
    actionLabel: string;
    children: ReactNode;
    onOpen: () => void;
}) {
    const { colors, mode } = useTheme();
    const dark = mode === "dark";
    const muted = dark ? colors.textSecondary : "#565D69";
    const travelMode = summary.mode === "CAR" ? "자동차" : "대중교통";
    const hasDuration = typeof summary.minutes === "number" && Number.isFinite(summary.minutes) && summary.minutes > 0;
    const transport = hasDuration
        ? `${summary.mode === "CAR" ? "차로" : "대중교통으로"} ${formatRouteDuration(summary.minutes ?? undefined)}` : travelMode;
    const clock = summary.actualDeparture || summary.departure || summary.arrivalTarget;
    const status = summary.actualDeparture ? "출발 완료" : summary.departure ? DEPARTURE_TIME_LABEL
        : summary.arrivalTarget ? "도착 목표" : "이동 경로";
    const label = summary.day ? `${summary.day} ${status}` : status;

    return (
        <View style={[styles.card, { backgroundColor: dark ? colors.surface : colors.surface2 }]}>
            <View style={styles.summary}>
                <View style={styles.labels}>
                    <Text style={[styles.label, { color: muted }]}>{label}</Text>
                    <Text style={[styles.mode, { color: muted }]}>{transport}</Text>
                </View>
                {clock && (
                    <Text accessibilityLiveRegion="polite" style={[styles.clock, { color: colors.textPrimary }]}>{clock}</Text>
                )}
                <Text accessibilityLabel={`${summary.origin}에서 ${summary.destination}까지`}
                    lineBreakStrategyIOS="hangul-word" style={[styles.route, { color: colors.textPrimary }]}>
                    {`${summary.origin} → ${summary.destination}`}
                </Text>
                {!summary.actualDeparture && children}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={actionLabel}
                accessibilityHint="길안내에 사용할 지도 앱을 선택합니다." onPress={onOpen}
                style={({ pressed }) => [buttonStyles.primary, styles.action, actionFill(pressed)]}>
                <Ionicons name="trail-sign-outline" color={actions.onPrimary} size={19} accessible={false} importantForAccessibility="no" />
                <Text style={buttonStyles.primaryText}>{actionLabel}</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    card: { borderRadius: 16, padding: 20, gap: 20 },
    summary: { gap: 6 },
    labels: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    label: { ...typography.control, flexShrink: 1 },
    mode: { ...typography.label, flexShrink: 1 },
    clock: { fontSize: 28, lineHeight: 36, fontWeight: "700", letterSpacing: -0.55, fontVariant: ["tabular-nums"] },
    route: typography.value,
    action: { paddingVertical: 10, flexDirection: "row", gap: 8 },
});
