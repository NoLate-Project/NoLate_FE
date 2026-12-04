import React from "react";
import { Platform, requireNativeComponent, StyleSheet, type ViewProps, UIManager } from "react-native";
import Reanimated, { type SharedValue, useAnimatedProps, useAnimatedStyle, useDerivedValue } from "react-native-reanimated";

type BlurViewProps = ViewProps & { strength?: number; dark: boolean };

const nativeViewName = "NoLateCalendarWeekBlur";
const NativeWeekBlur = Platform.OS === "ios" && UIManager.getViewManagerConfig(nativeViewName)
    ? Reanimated.createAnimatedComponent(requireNativeComponent<BlurViewProps>(nativeViewName))
    : null;

type Props = {
    top: number;
    height: number;
    dark: boolean;
    focus: SharedValue<number>;
    backgroundColor?: string;
};

export function CalendarWeekBlur({ top, height, dark, focus, backgroundColor }: Props) {
    const obscuredState = {
        pointerEvents: "none" as const,
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants" as const,
    };
    const bounds = { position: "absolute" as const, top, height, left: 0, right: 0, zIndex: 2 };
    const blurProgress = useDerivedValue(() => Math.min(focus.value, (1 - focus.value) * 4));
    const animatedProps = useAnimatedProps(() => ({ strength: blurProgress.value * 0.36 }));
    const hasNativeBlur = NativeWeekBlur !== null;
    const fade = useAnimatedStyle(() => {
        const progress = focus.value;
        const opacity = hasNativeBlur
            ? Math.max(0, (progress - 0.2) / 0.8)
            : progress;
        return { opacity };
    });

    return (
        <Reanimated.View {...obscuredState} style={bounds}>
            {NativeWeekBlur ? (
                <NativeWeekBlur style={StyleSheet.absoluteFill} dark={dark} animatedProps={animatedProps} />
            ) : null}
            <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor }, fade]} />
        </Reanimated.View>
    );
}
