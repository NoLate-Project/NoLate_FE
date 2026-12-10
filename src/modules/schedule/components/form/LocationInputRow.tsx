import { typography } from "../../../theme/typography";
import React from "react";
import { ActionSheetIOS, Alert, Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useScheduleFormGroup } from "./ScheduleFormGroup";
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
    const { colors } = useTheme();
    const { accent, muted } = useScheduleFormGroup();

    const hasRoute = !!routeInfo || !!originValue || !!destinationValue;
    const inDepartureCard = variant === "edit" && durationInTravelDetails;
    const editingRoute = variant === "edit" && hasRoute && !!onClear;
    const missingEndpoint = variant === "edit" && !routeInfo && (!originValue || !destinationValue)
        ? (!destinationValue ? "도착지 선택" : "출발지 선택") : undefined;
    const showEmptyRouteAccent = !hasRoute && !wrapTitle;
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
    function openRouteActions() {
        if (Platform.OS === "ios") {
            ActionSheetIOS.showActionSheetWithOptions({
                options: ["경로 수정", "경로 지우기", "취소"], destructiveButtonIndex: 1, cancelButtonIndex: 2,
            }, index => {
                if (index === 0) onPress();
                else if (index === 1) onClear?.();
            });
            return;
        }
        Alert.alert("이동 경로", routeText, [
            { text: "경로 수정", onPress }, { text: "경로 지우기", style: "destructive", onPress: onClear },
            { text: "취소", style: "cancel" },
        ]);
    }
    return (
        <View style={styles.section}>
            <View
                testID="location-input-card"
                style={styles.card}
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
                            inDepartureCard && styles.editRoute,
                            hasRoute && onClear
                                ? styles.routeButtonWithClear
                                : styles.routeButtonWithoutClear,
                            pressed && styles.pressed,
                        ]}
                    >
                        {!inDepartureCard && (routeInfo || showEmptyRouteAccent) && (
                            <Ionicons accessible={false} name="navigate-outline" size={16} color={accent} />
                        )}
                        <View style={styles.textGroup}>
                            <Text numberOfLines={wrapTitle ? undefined : 2} lineBreakStrategyIOS="hangul-word" style={[styles.routeTitle, { color: colors.textPrimary }]}>
                                {routeText}
                            </Text>
                            {inDepartureCard ? null : hasRoute && missingEndpoint ? (
                                <Text style={[styles.routeMeta, { color: accent }]}>{missingEndpoint}</Text>
                            ) : hasRoute ? (
                                <Text style={[styles.routeMeta, { color: muted }]}>
                                    {durationInTravelDetails ? modeText : routeMeta}
                                </Text>
                            ) : (
                                <Text style={[styles.routeMeta, { color: muted }]}>
                                    이동수단 선택
                                </Text>
                            )}
                        </View>
                        {!editingRoute && <View style={!hasRoute && !showEmptyRouteAccent && styles.chevronIcon}>
                            <Ionicons
                                accessible={false}
                                name="chevron-forward-outline"
                                size={16}
                                color={muted}
                            />
                        </View>}
                    </Pressable>
                    {hasRoute && onClear ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={editingRoute ? "이동 경로 더보기" : "설정한 이동 경로 지우기"}
                            hitSlop={{ top: 8, right: 8, bottom: 8, left: 4 }}
                            onPress={editingRoute ? openRouteActions : onClear}
                            style={styles.clearButton}
                        >
                            <View
                                testID="location-input-clear-surface"
                                style={styles.clearIconSurface}
                            >
                                <Ionicons accessible={false} name={editingRoute ? "ellipsis-horizontal-outline" : "close-outline"} size={editingRoute ? 21 : 18} color={muted} />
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
    section: {
        paddingVertical: 4,
    },
    pressed: { opacity: 0.6 },
    card: {
        borderWidth: 0,
        overflow: "visible",
    },
    highlightBorder: {
        borderColor: FORM_ACCENT,
        borderWidth: 1.5,
        borderRadius: 14,
    },
    highlightFill: {
        borderRadius: 10,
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
        minHeight: 60,
        paddingLeft: 0,
        paddingVertical: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    editRoute: { minHeight: 48, paddingTop: 6, paddingBottom: 12 },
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
    routeTitle: typography.value,
    routeMeta: {
        ...typography.label,
        marginTop: 4,
    },
    chevronIcon: {
        opacity: 0.7,
    },
    clearButton: {
        width: 44,
        height: 44,
        marginRight: -12,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "transparent",
    },
    clearIconSurface: {
        backgroundColor: "transparent",
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
});
