import React, { useLayoutEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet } from "react-native";
import { useSystemReduceMotion } from "../modules/performance/useSystemReduceMotion";
import { AnalysisScan, CardShadow, LoadingCardReflection, RouteTrail, SaveLayers, SyncRipples } from "./NoLateLoadingMarkEffects";

const artwork = require("../../assets/nolate-loading-mark.png");
const durations = { launch: 1880, analysis: 1420, route: 1550, sync: 1860, save: 1320 };
export type NoLateLoadingMotion = keyof typeof durations;

type Props = {
    size: number;
    delayMs?: number;
    durationMs?: number;
    startup?: boolean;
    motion?: NoLateLoadingMotion;
    animate?: boolean;
};

function cardStyle(motion: NoLateLoadingMotion, size: number, phase: Animated.Value) {
    if (motion === "launch") {
        const inputRange = [0, 0.08, 0.19, 0.32, 0.47, 0.63, 1];
        return {
            transform: [
                { perspective: size * 4 },
                { translateY: phase.interpolate({ inputRange, outputRange: [0, -size * 0.04, -size * 0.16, -size * 0.20, -size * 0.08, 0, 0] }) },
                { rotateY: phase.interpolate({ inputRange, outputRange: ["0deg", "-10deg", "-28deg", "-16deg", "6deg", "0deg", "0deg"] }) },
                { rotate: phase.interpolate({ inputRange, outputRange: ["0deg", "-3deg", "-8deg", "-6deg", "1deg", "0deg", "0deg"] }) },
                { scale: phase.interpolate({ inputRange, outputRange: [1, 1.01, 1.04, 1.08, 1.025, 1, 1] }) },
            ],
        };
    }
    if (motion === "route") {
        return {
            transform: [
                { translateX: phase.interpolate({
                    inputRange: [0, 0.16, 0.36, 0.65, 0.82, 1],
                    outputRange: [0, -size * 0.08, -size * 0.04, size * 0.08, 0, 0],
                }) },
            ],
        };
    }
    if (motion === "save") {
        const inputRange = [0, 0.18, 0.42, 0.54, 0.70, 1];
        return {
            transform: [
                { translateY: phase.interpolate({ inputRange, outputRange: [0, -size * 0.11, -size * 0.08, -size * 0.02, 0, 0] }) },
                { scale: phase.interpolate({ inputRange, outputRange: [1, 1.02, 1.03, 1, 1, 1] }) },
            ],
        };
    }
    if (motion === "sync" && size >= 34) return undefined;
    if (motion === "analysis" && size >= 58) return undefined;

    return {
        transform: [{ scale: phase.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1.14, 1] }) }],
    };
}

export default function NoLateLoadingMark({ size, delayMs = 150, durationMs = 200, startup = false, motion = "sync", animate = true }: Props) {
    const reduceMotion = useSystemReduceMotion();
    const withEffects = animate && !reduceMotion;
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
        if (!withEffects) return;
        const cycle = Animated.loop(Animated.timing(phase, {
            toValue: 1,
            duration: durations[motion],
            easing: Easing.linear,
            useNativeDriver: true,
            isInteraction: false,
        }));
        cycle.start();
        return () => cycle.stop();
    }, [motion, phase, withEffects]);

    const analysisHasScan = motion === "analysis" && size >= 58;
    const largeAnalysis = analysisHasScan && size >= 96;
    const launchHasDepth = motion === "launch" && size >= 58;
    const routeHasTrail = motion === "route" && size >= 34;
    const largeRoute = routeHasTrail && size >= 58;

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
            {withEffects && (launchHasDepth || analysisHasScan) && <CardShadow phase={phase} size={size} lifts={launchHasDepth} />}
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
                {withEffects && launchHasDepth && <LoadingCardReflection phase={phase} size={size} />}
                {withEffects && analysisHasScan && <AnalysisScan phase={phase} size={size} />}
            </Animated.View>
            {withEffects && routeHasTrail && <RouteTrail phase={phase} size={size} />}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    stage: { alignItems: "center", justifyContent: "center" },
});
