import { StyleSheet } from "react-native";

/** notification 영역의 정적 스타일을 생성합니다. */
export function createNotificationStyles() {
    return StyleSheet.create({
        notificationEditor: {
        flex: 1,
        minHeight: 0,
    },
        notificationEditorContent: {
        gap: 9,
        paddingBottom: 2,
    },
        notificationHero: {
        borderWidth: 1,
        borderRadius: 16,
        padding: 12,
    },
        notificationDepartureTime: {
        fontSize: 30,
        lineHeight: 37,
        fontWeight: "700",
        fontVariant: ["tabular-nums"],
    },
        notificationDepartureTimeLarge: {
        fontSize: 19,
        lineHeight: 24,
    },
        notificationRouteSummary: {
        marginTop: 10,
        paddingTop: 10,
        borderTopWidth: StyleSheet.hairlineWidth,
        gap: 5,
    },
        notificationRouteMetric: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "baseline",
        gap: 10,
    },
        notificationRouteMetricLarge: {
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 2,
    },
        notificationRouteMetricLabel: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: "600",
    },
        notificationRouteMetricValue: {
        fontSize: 14,
        lineHeight: 19,
        fontWeight: "700",
    },
        notificationControlCard: {
        borderWidth: 1,
        borderRadius: 16,
        padding: 12,
    },
        notificationRouteRequired: {
        paddingTop: 14,
        paddingBottom: 12,
        gap: 10,
    },
        notificationRouteIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 4,
    },
        notificationRouteTitle: {
        fontSize: 17,
        lineHeight: 23,
        fontWeight: "700",
    },
        notificationRouteBody: {
        fontSize: 13,
        lineHeight: 19,
        fontWeight: "500",
    },
    });
}
