import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { formatRouteDuration } from "../../routeInfo";
import type { ExternalMapRoute } from "../../externalMapRoute";

export type DepartureMapSummary = {
    mode: ExternalMapRoute["mode"];
    origin: string;
    destination: string;
    notificationLabel: string;
    minutes?: number | null;
    departure?: string;
};

export default function DepartureMapCard({ summary, children, onOpen }: {
    summary: DepartureMapSummary;
    children: ReactNode;
    onOpen: () => void;
}) {
    const { colors, mode } = useTheme();
    const dark = mode === "dark";
    const blue = dark ? "#96B8FF" : "#245CC7";
    const travelMode = summary.mode === "CAR" ? "자동차" : "대중교통";
    const hasDuration = typeof summary.minutes === "number" && Number.isFinite(summary.minutes) && summary.minutes > 0;
    const transport = hasDuration ? `${travelMode} · ${formatRouteDuration(summary.minutes ?? undefined)}` : travelMode;

    return (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.summary}>
                <View style={styles.labels}>
                    <Text style={[styles.label, { color: colors.textSecondary }]}>{summary.departure ? "추천 출발" : "이동 경로"}</Text>
                    <Text style={[styles.mode, { color: colors.textSecondary }]}>{transport}</Text>
                </View>
                {summary.departure && (
                    <Text accessibilityLiveRegion="polite" style={[styles.clock, { color: colors.textPrimary }]}>{summary.departure}</Text>
                )}
                <Text accessibilityLabel={`${summary.origin}에서 ${summary.destination}까지`}
                    lineBreakStrategyIOS="hangul-word" style={[styles.route, { color: colors.textPrimary }]}>
                    {`${summary.origin} → ${summary.destination}`}
                </Text>
                {children}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="지도 앱 열기" onPress={onOpen}
                style={({ pressed }) => [styles.action, { backgroundColor: dark
                    ? (pressed ? "#243C63" : "#172944")
                    : (pressed ? "#DFEAFF" : "#F2F6FF") }]}>
                <Ionicons name="map-outline" color={blue} size={20} accessible={false} importantForAccessibility="no" />
                <Text style={[styles.actionText, { color: blue }]}>지도 앱 열기</Text>
                <Ionicons name="chevron-forward-outline" color={blue} size={18} accessible={false} importantForAccessibility="no" />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, overflow: "hidden" },
    summary: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, gap: 4 },
    labels: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    label: { fontSize: 13, lineHeight: 19, fontWeight: "600", flexShrink: 1 },
    mode: { fontSize: 13, lineHeight: 19, fontWeight: "500", flexShrink: 1 },
    clock: { fontSize: 28, lineHeight: 36, fontWeight: "700", fontVariant: ["tabular-nums"] },
    route: { fontSize: 15, lineHeight: 22, fontWeight: "500" },
    action: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 9 },
    actionText: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: "700" },
});
