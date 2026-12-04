import React, { useEffect, useState, type ReactNode } from "react";
import {
    StyleSheet,
    View,
    type LayoutChangeEvent,
    type StyleProp,
    type ViewStyle,
} from "react-native";
import Reanimated, {
    cancelAnimation,
    Easing,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withTiming,
} from "react-native-reanimated";

import { useTheme } from "../../../theme/ThemeContext";

const SCAN_DURATION_MS = 1_900;
const SCAN_BAND_HEIGHT = 18;
const DEFAULT_RADIUS = 20;

type Props = {
    active: boolean;
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    borderRadius?: number;
    accessibilityLabel?: string;
};

export function shouldAnimatePhotoScan(
    active: boolean,
    reduceMotionEnabled: boolean,
    frameHeight: number
) {
    return active && !reduceMotionEnabled && frameHeight > 0;
}

export function resolvePhotoScanTranslateY(progress: number, frameHeight: number) {
    "worklet";
    const normalizedProgress = Math.max(0, Math.min(1, progress / 0.88));
    const safeHeight = Math.max(0, frameHeight);

    return -SCAN_BAND_HEIGHT
        + normalizedProgress * (safeHeight + SCAN_BAND_HEIGHT);
}

/**
 * 선택되거나 촬영된 사진 위에서만 동작하는 OCR 후처리 효과다.
 * 자식 이미지를 감싸므로 스캔 밴드가 다른 모달 콘텐츠까지 번지지 않는다.
 */
export default function QuickSchedulePhotoScanEffect({
    active,
    children,
    style,
    borderRadius = DEFAULT_RADIUS,
    accessibilityLabel,
}: Props) {
    const { mode } = useTheme();
    const reduceMotionEnabled = useReducedMotion();
    const [frameHeight, setFrameHeight] = useState(0);
    const scanProgress = useSharedValue(0);
    const isDark = mode === "dark";
    const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;

    useEffect(() => {
        cancelAnimation(scanProgress);

        if (!active) {
            scanProgress.value = 0;
            return () => cancelAnimation(scanProgress);
        }

        if (!shouldAnimatePhotoScan(active, reduceMotionEnabled, frameHeight)) {
            // 동작 줄이기에서는 레이저를 멈춰 두는 대신 정적인 포커스만 남긴다.
            scanProgress.value = 0;
            return () => cancelAnimation(scanProgress);
        }

        scanProgress.value = 0;
        scanProgress.value = withRepeat(
            withTiming(1, {
                duration: SCAN_DURATION_MS,
                easing: Easing.linear,
            }),
            -1,
            false
        );

        return () => cancelAnimation(scanProgress);
    }, [active, frameHeight, reduceMotionEnabled, scanProgress]);

    const scanBandAnimatedStyle = useAnimatedStyle(() => ({
        opacity: interpolate(scanProgress.value, [0, 0.1, 0.76, 0.88, 1], [0, 1, 1, 0, 0]),
        transform: [{
            translateY: resolvePhotoScanTranslateY(scanProgress.value, frameHeight),
        }],
    }), [frameHeight]);

    const handleLayout = (event: LayoutChangeEvent) => {
        const nextHeight = Math.max(0, event.nativeEvent.layout.height);
        setFrameHeight((currentHeight) => (
            Math.abs(currentHeight - nextHeight) > 0.5 ? nextHeight : currentHeight
        ));
    };

    return (
        <View
            testID="quick-schedule-photo-scan-frame"
            onLayout={handleLayout}
            style={[styles.frame, { borderRadius }, style]}
        >
            {children}

            {active && (
                <View
                    pointerEvents="none"
                    testID="quick-schedule-photo-scan-overlay"
                    accessible={Boolean(accessibilityLabel)}
                    accessibilityRole={accessibilityLabel ? "progressbar" : undefined}
                    accessibilityLabel={accessibilityLabel}
                    accessibilityLiveRegion={accessibilityLabel ? "polite" : undefined}
                    accessibilityState={accessibilityLabel ? { busy: true } : undefined}
                    style={styles.overlay}
                >
                    <View
                        testID="quick-schedule-photo-scan-tint"
                        style={[styles.tint, { backgroundColor: palette.tint }]}
                    />

                    <View testID="quick-schedule-photo-scan-corners" style={styles.focusCorners}>
                        <View
                            style={[
                                styles.focusCorner,
                                styles.focusCornerTopLeft,
                                { borderColor: palette.frame },
                            ]}
                        />
                        <View
                            style={[
                                styles.focusCorner,
                                styles.focusCornerTopRight,
                                { borderColor: palette.frame },
                            ]}
                        />
                        <View
                            style={[
                                styles.focusCorner,
                                styles.focusCornerBottomLeft,
                                { borderColor: palette.frame },
                            ]}
                        />
                        <View
                            style={[
                                styles.focusCorner,
                                styles.focusCornerBottomRight,
                                { borderColor: palette.frame },
                            ]}
                        />
                    </View>

                    {!reduceMotionEnabled && (
                        <Reanimated.View
                            testID="quick-schedule-photo-scan-band"
                            style={[
                                styles.scanBand,
                                scanBandAnimatedStyle,
                            ]}
                        >
                            <View style={[styles.scanTrail, { backgroundColor: palette.trail }]} />
                            <View style={[styles.scanLine, { backgroundColor: palette.line }]} />
                        </Reanimated.View>
                    )}
                </View>
            )}
        </View>
    );
}

const DARK_PALETTE = {
    tint: "rgba(6, 17, 37, 0.12)",
    frame: "#B7D3FF",
    trail: "rgba(85, 148, 255, 0.17)",
    line: "#75ADFF",
};

const LIGHT_PALETTE = {
    tint: "rgba(23, 88, 200, 0.055)",
    frame: "#4C85E8",
    trail: "rgba(36, 107, 254, 0.14)",
    line: "#246BFE",
};

const styles = StyleSheet.create({
    frame: {
        position: "relative",
        overflow: "hidden",
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        overflow: "hidden",
    },
    tint: {
        ...StyleSheet.absoluteFillObject,
    },
    focusCorners: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 2,
    },
    focusCorner: {
        position: "absolute",
        width: 17,
        height: 17,
    },
    focusCornerTopLeft: {
        top: 8,
        left: 8,
        borderTopWidth: 2,
        borderLeftWidth: 2,
        borderTopLeftRadius: 8,
    },
    focusCornerTopRight: {
        top: 8,
        right: 8,
        borderTopWidth: 2,
        borderRightWidth: 2,
        borderTopRightRadius: 8,
    },
    focusCornerBottomLeft: {
        bottom: 8,
        left: 8,
        borderBottomWidth: 2,
        borderLeftWidth: 2,
        borderBottomLeftRadius: 8,
    },
    focusCornerBottomRight: {
        right: 8,
        bottom: 8,
        borderRightWidth: 2,
        borderBottomWidth: 2,
        borderBottomRightRadius: 8,
    },
    scanBand: {
        position: "absolute",
        top: 0,
        right: 6,
        left: 6,
        height: SCAN_BAND_HEIGHT,
        justifyContent: "flex-end",
        zIndex: 1,
    },
    scanTrail: {
        ...StyleSheet.absoluteFillObject,
        borderTopLeftRadius: 6,
        borderTopRightRadius: 6,
    },
    scanLine: {
        height: 2,
        borderRadius: 1,
    },
});
