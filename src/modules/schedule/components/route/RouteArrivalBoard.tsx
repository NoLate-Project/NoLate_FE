import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
    DisclosureChevron,
    getArrivalClockText,
    getArrivalWaitText,
    getStationArrivalDestination,
    getStationArrivalProgress,
} from "./RouteStepTimeline.helpers";
import { getTransitArrivalAttributeLabels } from "./transitArrivalPresentation";
import type { TransitArrivalInfo } from "../../../../api/transitArrivals";

export const ARRIVAL_DETAIL_LIMIT = 6;
const PREVIEW_LIMIT = 2;

export default function RouteArrivalBoard({
    stepId, kind, arrivals, now, updatedClock, delayed, dark, ink, muted, reduceMotion, expanded, onToggle, inline = false,
}: {
    stepId: string;
    kind: "BUS" | "SUBWAY";
    arrivals: TransitArrivalInfo[];
    now: number;
    updatedClock?: string;
    delayed: boolean;
    dark: boolean;
    ink: string;
    muted: string;
    reduceMotion: boolean;
    expanded: boolean;
    inline?: boolean;
    onToggle: () => void;
}) {
    const border = dark ? "#363D48" : "#DCE2E9";
    const urgent = dark ? "#FF9A94" : "#A9271D";
    const rows = arrivals.slice(0, ARRIVAL_DETAIL_LIMIT).map(arrival => ({
        wait: getArrivalWaitText(arrival, now),
        clock: getArrivalClockText(arrival),
        destination: getStationArrivalDestination(arrival),
        progress: getStationArrivalProgress(arrival),
        attributes: getTransitArrivalAttributeLabels(arrival),
    }));
    const hasDetails = rows.length > PREVIEW_LIMIT
        || rows.some(row => row.clock || row.progress || row.destination.length > 10);
    const showDetails = expanded && hasDetails;
    const name = kind === "BUS" ? "버스" : "열차";
    const heading = delayed ? "갱신 지연" : "실시간 도착";
    const showUpdatedClock = !inline || showDetails || delayed;

    return (
        <View
            testID={`route-arrival-board-${stepId}`}
            style={[styles.board, { borderColor: border, backgroundColor: dark ? "#1B2028" : "#FFFFFF" },
                inline && styles.inlineBoard]}
        >
            <View style={styles.header}>
                <View style={styles.headerInfo}>
                    <Text style={[styles.heading, { color: ink }]}
                        accessibilityLabel={updatedClock && !showUpdatedClock ? `${heading}, ${updatedClock} 기준` : undefined}>
                        {heading}
                    </Text>
                    {updatedClock && showUpdatedClock && <Text style={[styles.timestamp, { color: muted }]}>{updatedClock} 기준</Text>}
                </View>
                {hasDetails && (
                    <Pressable
                        testID={`route-arrival-detail-${stepId}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${name} 도착 정보 ${showDetails ? "접기" : "더보기"}`}
                        accessibilityState={{ expanded: showDetails }}
                        onPress={onToggle}
                        style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.62 : 1 }]}
                    >
                        <Text style={[styles.toggleLabel, { color: ink }]}>{showDetails ? "접기" : "상세 보기"}</Text>
                        <DisclosureChevron expanded={showDetails} reduceMotion={reduceMotion} size={14} color={muted} />
                    </Pressable>
                )}
            </View>
            {rows.slice(0, showDetails ? ARRIVAL_DETAIL_LIMIT : PREVIEW_LIMIT).map((row, index) => {
                const isUrgent = row.wait === "곧 도착" || row.wait === "도착";
                const detail = [row.clock ? `${row.clock} ${row.wait === "도착" ? "도착" : "도착 예정"}` : undefined, row.progress]
                    .filter(Boolean).join(" · ");
                return (
                    <View
                        key={index}
                        accessible
                        accessibilityLabel={[row.wait, row.destination, showDetails ? detail : undefined, ...row.attributes].filter(Boolean).join(", ")}
                        style={[styles.row, { borderTopColor: border }]}
                    >
                        <Text style={[styles.wait, { color: delayed ? muted : isUrgent ? urgent : ink }]}>{row.wait}</Text>
                        <View style={styles.description}>
                            {!!row.destination && (
                                <Text numberOfLines={showDetails ? undefined : 1} lineBreakStrategyIOS="hangul-word" style={[styles.destination, { color: ink }]}>
                                    {row.destination}
                                </Text>
                            )}
                            {showDetails && !!detail && <Text style={[styles.detail, { color: muted }]}>{detail}</Text>}
                        </View>
                        {row.attributes.length > 0 && (
                            <Text style={[styles.attribute, { color: muted }]}>{row.attributes.join(" · ")}</Text>
                        )}
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    board: { marginTop: 12, paddingHorizontal: 12, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
    inlineBoard: {
        borderWidth: 0,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderRadius: 0,
        paddingHorizontal: 0,
        backgroundColor: "transparent",
    },
    header: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    headerInfo: { flexShrink: 1, flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 8 },
    heading: { fontSize: 13, fontWeight: "600" },
    timestamp: { fontSize: 12, fontVariant: ["tabular-nums"] },
    row: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth },
    wait: { minWidth: 53, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
    description: { flex: 1, minWidth: 0, gap: 4 },
    destination: { fontSize: 14, lineHeight: 19, fontWeight: "500" },
    detail: { fontSize: 12, lineHeight: 17, fontVariant: ["tabular-nums"] },
    attribute: { fontSize: 12, fontWeight: "500", maxWidth: 56 },
    toggle: {
        minHeight: 44, minWidth: 44, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4,
    },
    toggleLabel: { fontSize: 13, fontWeight: "600" },
});
