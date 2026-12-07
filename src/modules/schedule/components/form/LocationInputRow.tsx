import React from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../../theme/ThemeContext";
import type { TravelMode } from "../../types";
import { getTravelModeLabel } from "../../travelMode";
import { formatRouteDuration, type RouteInfo } from "../../routeInfo";
import { FORM_ACCENT } from "./scheduleAddModalModel";

type Props = {
    originValue: string;
    destinationValue: string;
    travelMode?: TravelMode;
    travelMinutes?: number | null;
    routeInfo?: RouteInfo;
    durationInTravelDetails?: boolean;
    onPress: () => void;
    onClear?: () => void;
    routeButtonRef?: React.Ref<React.ComponentRef<typeof Pressable>>;
    highlightOpacity?: Animated.Value;
    variant?: "create" | "edit";
    wrapTitle?: boolean;
    footer?: React.ReactNode;
};

// 일정 폼의 이동 경로와 예상 소요 시간을 같은 카드에 표시한다.
export default function LocationInputRow({
    originValue,
    destinationValue,
    travelMode,
    travelMinutes,
    routeInfo,
    durationInTravelDetails,
    onPress,
    onClear,
    routeButtonRef,
    highlightOpacity,
    variant = "create",
    wrapTitle = false,
    footer,
}: Props) {
    const { colors, mode } = useTheme();

    const hasRoute = !!routeInfo || !!originValue || !!destinationValue;
    const showEmptyRouteAccent = !hasRoute && !wrapTitle;
    const isSavedRouteInEdit = !!routeInfo && variant === "edit";
    const accent = mode === "dark" ? "#4B9DFF" : FORM_ACCENT;
    const routeText =
        routeInfo
            ? `${routeInfo.originName} → ${routeInfo.destinationName}`
            : hasRoute && originValue && destinationValue
            ? `${originValue} → ${destinationValue}`
            : hasRoute
                ? originValue || destinationValue
                : "출발지·도착지 추가";
    const modeText = travelMode ? getTravelModeLabel(travelMode) : "이동수단 미지정";
    const expectedMinutes = variant === "edit" && travelMinutes !== undefined
        ? travelMinutes : routeInfo?.totalDurationMinutes ?? travelMinutes;
    const routeMeta = typeof expectedMinutes === "number"
        ? `${modeText} · 약 ${formatRouteDuration(expectedMinutes)}`
        : modeText;
    return (
        <View style={hasRoute ? styles.routeSection : styles.section}>
            <Text style={[styles.label, { color: colors.textPrimary }]}>이동 정보</Text>
            <View
                testID="location-input-card"
                style={[
                    styles.card,
                    {
                        borderColor: isSavedRouteInEdit ? (mode === "dark" ? "#34465E" : "#D8E5F8") : colors.border,
                        backgroundColor: isSavedRouteInEdit ? colors.surface : colors.surface2,
                    },
                ]}
            >
                {highlightOpacity && (
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            StyleSheet.absoluteFill,
                            variant === "edit" ? styles.highlightBorder : styles.highlightFill,
                            { opacity: highlightOpacity },
                        ]}
                    />
                )}
                <View style={styles.contentRow}>
                    <Pressable
                        ref={routeButtonRef}
                        testID="location-input-pressable"
                        accessibilityRole="button"
                        accessibilityLabel={hasRoute ? `이동 경로 수정, ${routeText}` : "출발지와 도착지 추가"}
                        accessibilityHint={hasRoute ? `${routeMeta}. 출발지와 도착지를 설정합니다` : "출발지와 도착지를 설정합니다"}
                        onPress={onPress}
                        style={({ pressed }) => [
                            styles.routeButton,
                            hasRoute && onClear
                                ? styles.routeButtonWithClear
                                : styles.routeButtonWithoutClear,
                            pressed && { backgroundColor: isSavedRouteInEdit ? colors.surface2 : colors.surface },
                        ]}
                    >
                        {(routeInfo || showEmptyRouteAccent) && (
                            <Ionicons accessible={false} name="navigate-outline" size={16} color={accent} />
                        )}
                        <View style={styles.textGroup}>
                            <Text numberOfLines={wrapTitle ? undefined : 2} lineBreakStrategyIOS="hangul-word" style={[styles.routeTitle, { color: colors.textPrimary }]}>
                                {routeText}
                            </Text>
                            {hasRoute ? (
                                <Text style={[styles.routeMeta, { color: colors.textSecondary }]}>
                                    {durationInTravelDetails ? modeText : routeMeta}
                                </Text>
                            ) : (
                                <Text style={[styles.routeMeta, { color: colors.textSecondary }]}>
                                    이동수단 선택
                                </Text>
                            )}
                        </View>
                        <View style={!hasRoute && !showEmptyRouteAccent && styles.chevronIcon}>
                            <Ionicons
                                accessible={false}
                                name={hasRoute ? "pencil-outline" : "chevron-forward-outline"}
                                size={16}
                                color={hasRoute || showEmptyRouteAccent ? accent : colors.textSecondary}
                            />
                        </View>
                    </Pressable>
                    {hasRoute && onClear ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="설정한 이동 경로 지우기"
                            hitSlop={{ top: 8, right: 8, bottom: 8, left: 4 }}
                            onPress={onClear}
                            style={styles.clearButton}
                        >
                            <View
                                testID="location-input-clear-surface"
                                style={[
                                    styles.clearIconSurface,
                                    { backgroundColor: colors.surface },
                                ]}
                            >
                                <Ionicons accessible={false} name="close-outline" size={14} color={colors.textSecondary} />
                            </View>
                        </Pressable>
                    ) : null}
                </View>
            </View>
            {footer}
        </View>
    );
}

const styles = StyleSheet.create({
    routeSection: { marginBottom: 4 },
    section: {
        marginBottom: 14,
    },
    label: {
        marginBottom: 6,
        fontSize: 16,
        fontWeight: "700",
    },
    card: {
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 14,
        overflow: "hidden",
    },
    highlightBorder: {
        borderColor: FORM_ACCENT,
        borderWidth: 1.5,
        borderRadius: 14,
    },
    highlightFill: {
        backgroundColor: FORM_ACCENT,
    },
    contentRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    routeButton: {
        flex: 1,
        minWidth: 0,
        minHeight: 58,
        paddingLeft: 12,
        paddingVertical: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    routeButtonWithClear: {
        paddingRight: 2,
    },
    routeButtonWithoutClear: {
        paddingRight: 10,
    },
    textGroup: {
        flex: 1,
        minWidth: 0,
    },
    routeTitle: {
        fontSize: 15,
        fontWeight: "600",
    },
    routeMeta: {
        marginTop: 4,
        fontSize: 14,
        fontWeight: "500",
    },
    chevronIcon: {
        opacity: 0.7,
    },
    clearButton: {
        width: 44,
        height: 44,
        marginRight: 6,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "transparent",
    },
    clearIconSurface: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
});
