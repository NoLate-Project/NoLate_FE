import { typography } from "../../modules/theme/typography";
import { actionFill, buttonStyles } from "../../modules/theme/actions";
import React, { useCallback, useRef } from "react";
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";

import { RouteSelectFavoriteSaveSheet } from "./RouteSelectFavoriteSaveSheet";
import { RouteSelectMapPickerSheet } from "./RouteSelectMapPickerSheet";

import { RouteSelectSearchScreen } from "./RouteSelectSearchScreen";

import type { RouteSelectController } from "./useRouteSelectController";
import { Ionicons } from "./RouteSelectAnimatedControls";
import styles from "./route-select.styles";

const favoriteNoticeEntry = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
const favoriteNoticeExit = FadeOut.duration(140).reduceMotion(ReduceMotion.System);

type RouteSelectScreenContentProps = {
    controller: RouteSelectController;
};

/**
 * 일정의 장소와 이동수단을 선택한다.
 */
export function RouteSelectScreenContent({
    controller,
}: RouteSelectScreenContentProps) {
    const { favoriteSaveNotice, insets, routeUi } = controller;
    const mapButton = useRef<View>(null);
    const restoreMapButtonFocus = useCallback(() => {
        if (mapButton.current) AccessibilityInfo.sendAccessibilityEvent?.(mapButton.current, "focus");
    }, []);
    return (
        <>
            {controller.isEditingRoutePoint ? (
                <RouteSelectSearchScreen controller={controller} mapButton={mapButton} />
            ) : (
                <ScrollView style={{ backgroundColor: controller.colors.background }} contentContainerStyle={[
                    setup.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
                ]}>
                    <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={controller.close} style={setup.close}>
                        <Ionicons name="close-outline" size={26} color={routeUi.textPrimary} />
                    </Pressable>
                    <Text accessibilityRole="header" style={[setup.title, { color: routeUi.textPrimary }]}>출발 알림 설정</Text>
                    {(["origin", "destination"] as const).map(target => (
                        <Pressable key={target} accessibilityLabel={target === "origin" ? `출발지, ${controller.originText}` : `도착지, ${controller.destinationText}`} accessibilityRole="button" onPress={() => controller.openRoutePointEditor(target)}
                            style={[setup.row, { borderBottomColor: controller.colors.border }]}>
                            <Text style={{ color: controller.colors.textSecondary }}>{target === "origin" ? "출발지" : "도착지"}</Text>
                            <Text style={[setup.place, { color: routeUi.textPrimary }]}>{target === "origin" ? controller.originText : controller.destinationText}</Text>
                            <Ionicons name="chevron-forward-outline" size={18} color={controller.colors.textSecondary} />
                        </Pressable>
                    ))}
                    <Text style={[setup.label, { color: routeUi.textPrimary }]}>이동수단</Text>
                    <View style={setup.modes}>{(["TRANSIT", "CAR"] as const).map(mode => (
                        <Pressable key={mode} accessibilityLabel={mode === "TRANSIT" ? "대중교통" : "자동차"} accessibilityRole="radio" accessibilityState={{ checked: controller.travelMode === mode }}
                            onPress={() => controller.selectTravelMode(mode)} style={[setup.mode, { borderColor: controller.travelMode === mode
                                ? routeUi.accentBlue : controller.colors.border }]}>
                            <Ionicons name={mode === "TRANSIT" ? "bus-outline" : "car-outline"} size={20} color={routeUi.textPrimary} />
                            <Text style={[typography.control, { color: routeUi.textPrimary }]}>{mode === "TRANSIT" ? "대중교통" : "자동차"}</Text>
                        </Pressable>))}</View>
                    <Pressable accessibilityRole="button" onPress={controller.saveAlarmInputs}
                        style={({pressed}) => [setup.confirm, actionFill(pressed)]}>
                        <Text style={setup.confirmLabel}>확인</Text>
                    </Pressable>
                </ScrollView>
            )}
            {favoriteSaveNotice && (
                <Animated.View
                    entering={favoriteNoticeEntry}
                    exiting={favoriteNoticeExit}
                    pointerEvents="none"
                    accessibilityLiveRegion={Platform.OS === "android" ? "polite" : undefined}
                    style={[styles.favoriteSaveNotice, {
                        bottom: Math.max(insets.bottom, 16) + 12,
                        backgroundColor: routeUi.surface,
                        borderColor: routeUi.borderStrong,
                    }]}
                >
                    <Ionicons name="checkmark-circle-outline" size={20} color={routeUi.accentBlue} />
                    <Text maxFontSizeMultiplier={2} style={[styles.favoriteSaveNoticeText, { color: routeUi.textPrimary }]}>
                        {favoriteSaveNotice.message}
                    </Text>
                </Animated.View>
            )}
            <RouteSelectFavoriteSaveSheet controller={controller} />
            <RouteSelectMapPickerSheet controller={controller} onCancelDismissed={restoreMapButtonFocus} />
        </>
    );
}

const setup = StyleSheet.create({
    content: { paddingHorizontal: 20, flexGrow: 1 },
    close: { minWidth: 44, minHeight: 44, alignSelf: "flex-start", justifyContent: "center" },
    title: { ...typography.pageTitle, marginVertical: 20 },
    row: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
    place: { ...typography.body, flex: 1 },
    label: { ...typography.heading, marginTop: 28, marginBottom: 12 },
    modes: { flexDirection: "row", gap: 8, marginBottom: 32 },
    mode: { flex: 1, minHeight: 52, borderWidth: 1, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    confirm: { ...buttonStyles.primary, marginTop: "auto" },
    confirmLabel: buttonStyles.primaryText,
});
