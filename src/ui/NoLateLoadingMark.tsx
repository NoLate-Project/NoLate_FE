import React, { useLayoutEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet } from "react-native";
import { useSystemReduceMotion } from "../modules/performance/useSystemReduceMotion";
import { AnalysisBackdrop, AnalysisScan, LaunchFlare, RouteTrail, SaveLayers, SyncRipples } from "./NoLateLoadingMarkEffects";

const artwork = require("../../assets/nolate-loading-mark.png");
const durations = { launch: 1500, analysis: 1420, route: 1550, sync: 1860, save: 1320 };
export type NoLateLoadingMotion = keyof typeof durations;

type Props = {
    size: number;
    delayMs?: number;
    durationMs?: number;
    startup?: boolean;
    motion?: NoLateLoadingMotion;
};

function cardStyle(motion: NoLateLoadingMotion, size: number, phase: Animated.Value) {
    if (motion === "launch") {
        const inputRange = [0, 0.14, 0.34, 0.54, 0.72, 1];
        return {
            transform: [
                { perspective: size * 4 },
                { translateY: phase.interpolate({ inputRange, outputRange: [0, 3, -size * 0.30, 2, 0, 0] }) },
                { rotateY: phase.interpolate({ inputRange, outputRange: ["0deg", "-74deg", "21deg", "-8deg", "0deg", "0deg"] }) },
                { rotate: phase.interpolate({ inputRange, outputRange: ["0deg", "-8deg", "-15deg", "6deg", "0deg", "0deg"] }) },
                { scale: phase.interpolate({ inputRange, outputRange: [1, 0.83, 1.18, 0.98, 1, 1] }) },
            ],
        };
    }
    if (motion === "route") {
        return {
            transform: [
                { translateX: phase.interpolate({
                    inputRange: [0, 0.13, 0.75, 1],
                    outputRange: [0, -size * 0.15, size * 0.15, 0],
                }) },
            ],
        };
    }
    if (motion === "save") {
        const inputRange = [0, 0.18, 0.42, 0.54, 0.70, 1];
        return {
            transform: [
                { translateY: phase.interpolate({ inputRange, outputRange: [0, -size * 0.20, -size * 0.10, size * 0.07, 0, 0] }) },
                { scaleY: phase.interpolate({ inputRange, outputRange: [1, 1.02, 1, 0.88, 1, 1] }) },
            ],
        };
    }
    if (motion === "sync" && size >= 34) return undefined;
    if (motion === "analysis" && size >= 96) return undefined;

    return {
        transform: [{ scale: phase.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1.14, 1] }) }],
    };
}

export default function NoLateLoadingMark({ size, delayMs = 150, durationMs = 200, startup = false, motion = "sync" }: Props) {
    const reduceMotion = useSystemReduceMotion();
    const opacity = useRef(new Animated.Value(startup || reduceMotion ? 1 : 0)).current;
    const phase = useRef(new Animated.Value(0)).current;
    const revealed = useRef(false);

    useLayoutEffect(() => {
        if (startup || reduceMotion || revealed.current) {
            revealed.current = true;
            opacity.setValue(1);
            return;
        }
        const fade = Animated.timing(opacity, {
            toValue: 1, duration: durationMs, delay: delayMs, useNativeDriver: true, isInteraction: false,
        });
        fade.start(({ finished }) => { if (finished) revealed.current = true; });
        return () => fade.stop();
    }, [delayMs, durationMs, opacity, reduceMotion, startup]);

    useLayoutEffect(() => {
        phase.setValue(0);
        if (reduceMotion) return;
        const cycle = Animated.loop(Animated.timing(phase, {
            toValue: 1,
            duration: durations[motion],
            easing: Easing.linear,
            useNativeDriver: true,
            isInteraction: false,
        }));
        cycle.start();
        return () => cycle.stop();
    }, [motion, phase, reduceMotion]);

    const largeAnalysis = motion === "analysis" && size >= 96;
    const routeHasTrail = motion === "route" && size >= 34;
    const largeRoute = routeHasTrail && size >= 58;
    const withEffects = !reduceMotion;

    return (
        <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.stage, { opacity },
                largeAnalysis && { width: size * 1.72, height: size * 1.46 },
                routeHasTrail && { width: largeRoute ? size * 1.42 : size, paddingBottom: largeRoute ? 14 : 5 },
            ]}
        >
            {withEffects && largeAnalysis && <AnalysisBackdrop size={size} />}
            {withEffects && motion === "launch" && size >= 58 && <LaunchFlare phase={phase} />}
            {withEffects && motion === "sync" && size >= 34 && <SyncRipples phase={phase} size={size} />}
            {withEffects && motion === "save" && size >= 58 && <SaveLayers phase={phase} size={size} />}
            <Animated.View testID="nolate-loading-card" style={withEffects && cardStyle(motion, size, phase)}>
                <Image
                    source={artwork}
                    testID="nolate-loading-mark"
                    resizeMode="contain"
                    fadeDuration={0}
                    accessible={false}
                    accessibilityIgnoresInvertColors
                    style={{ width: size, height: size }}
                />
            </Animated.View>
            {withEffects && routeHasTrail && <RouteTrail phase={phase} size={size} />}
            {withEffects && largeAnalysis && <AnalysisScan phase={phase} size={size} />}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    stage: { alignItems: "center", justifyContent: "center" },
});
