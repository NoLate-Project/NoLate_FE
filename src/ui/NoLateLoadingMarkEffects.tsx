import React from "react";
import { Animated, StyleSheet, View } from "react-native";

type EffectProps = { size: number; phase: Animated.Value };
const lightBlue = "#55A7FC";

export function AnalysisBackdrop({ size }: Pick<EffectProps, "size">) {
    return (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
            <View style={[styles.scanHalo, { width: size * 1.41, height: size * 1.41, borderRadius: size }]} />
            <View style={[styles.scanHalo, { width: size * 1.18, height: size * 1.18, borderRadius: size }]} />
        </View>
    );
}

export function AnalysisScan({ phase, size }: EffectProps) {
    const scanY = phase.interpolate({ inputRange: [0, 0.14, 0.75, 1], outputRange: [-size * 0.58, -size * 0.58, size * 0.58, size * 0.58] });
    const opacity = phase.interpolate({ inputRange: [0, 0.14, 0.26, 0.64, 0.79, 1], outputRange: [0, 0, 1, 1, 0, 0] });

    return (
        <View testID="nolate-loading-scan" style={[StyleSheet.absoluteFill, styles.center]}>
            <View style={styles.scanBracketLeft} />
            <View style={styles.scanBracketRight} />
            <Animated.View style={[styles.scanLight, { opacity, transform: [{ translateY: scanY }] }]}>
                <View style={styles.scanStroke} />
            </Animated.View>
        </View>
    );
}

export function LaunchFlare({ phase }: Pick<EffectProps, "phase">) {
    const opacity = phase.interpolate({ inputRange: [0, 0.14, 0.29, 0.57, 1], outputRange: [0, 0, 1, 0, 0] });
    const spread = phase.interpolate({ inputRange: [0, 0.14, 0.57, 1], outputRange: [0.6, 0.6, 1.48, 1.48] });

    return (
        <Animated.View testID="nolate-loading-burst" style={[StyleSheet.absoluteFill, { opacity, transform: [{ scale: spread }] }]}>
            <View style={[styles.spark, { top: "16%", left: "-6%" }]} />
            <View style={[styles.spark, { top: "-6%", right: "-5%", width: 9, height: 9, backgroundColor: "#2476FF" }]} />
            <View style={[styles.spark, { top: "48%", right: "-12%", width: 5, height: 5 }]} />
        </Animated.View>
    );
}

export function RouteTrail({ phase, size }: EffectProps) {
    const trackWidth = size * (size >= 58 ? 1.38 : 1.04);
    const travel = phase.interpolate({ inputRange: [0, 0.12, 0.78, 1], outputRange: [0, 0, trackWidth - 8, trackWidth - 8] });
    const opacity = phase.interpolate({ inputRange: [0, 0.12, 0.25, 0.76, 0.9, 1], outputRange: [0, 0, 1, 1, 0, 0] });
    const endGlow = phase.interpolate({ inputRange: [0, 0.68, 0.78, 0.93, 1], outputRange: [0, 0, 0.70, 0, 0] });

    return (
        <View testID="nolate-loading-trail" style={[styles.track, { width: trackWidth }]}>
            <View style={styles.trackLine} />
            <View style={[styles.trackEndpoint, { left: 0 }]} />
            <View style={[styles.trackEndpoint, { right: 0 }]} />
            <Animated.View style={[styles.trackGlow, { opacity: endGlow }]} />
            <Animated.View style={[styles.trackDot, { opacity, transform: [{ translateX: travel }] }]} />
        </View>
    );
}

export function SyncRipples({ phase, size }: EffectProps) {
    return (
        <View testID="nolate-loading-ripple" style={[StyleSheet.absoluteFill, styles.center]}>
            {[0.05, 0.32].map(start => {
                const end = start + 0.60;
                const opacity = phase.interpolate({ inputRange: [0, start, start + 0.14, end, 1], outputRange: [0, 0, 0.80, 0, 0] });
                const scale = phase.interpolate({ inputRange: [0, start, end, 1], outputRange: [0.80, 0.80, 1.75, 1.75] });
                return <Animated.View key={start} style={[styles.syncRing, { width: size, height: size, borderRadius: size / 2, opacity, transform: [{ scale }] }]} />;
            })}
        </View>
    );
}

export function SaveLayers({ phase, size }: EffectProps) {
    const opacity = phase.interpolate({ inputRange: [0, 0.13, 0.27, 0.48, 0.66, 1], outputRange: [0, 0.65, 0.85, 0.38, 0, 0] });
    const front = phase.interpolate({ inputRange: [0, 0.16, 0.34, 0.62, 1], outputRange: [0, size * 0.18, size * 0.15, 0, 0] });
    const back = phase.interpolate({ inputRange: [0, 0.16, 0.34, 0.70, 1], outputRange: [0, size * 0.30, size * 0.26, 0, 0] });
    const shape = { width: size * 0.90, height: size * 0.86, borderRadius: size * 0.22 };

    return (
        <View testID="nolate-loading-stack" style={[StyleSheet.absoluteFill, styles.center]}>
            <Animated.View style={[styles.saveLayer, shape, { opacity, transform: [{ translateY: back }, { scale: 0.91 }] }]} />
            <Animated.View style={[styles.saveLayer, shape, { opacity, transform: [{ translateY: front }] }]} />
        </View>
    );
}

const styles = StyleSheet.create({
    center: { alignItems: "center", justifyContent: "center" },
    scanHalo: { position: "absolute", backgroundColor: "rgba(85,167,252,0.09)" },
    scanLight: {
        position: "absolute", left: 0, right: 0, height: 14, borderRadius: 7,
        alignItems: "center", justifyContent: "center", backgroundColor: "rgba(85,167,252,0.14)",
    },
    scanStroke: {
        width: "96%", height: 2, borderRadius: 1, backgroundColor: lightBlue,
        shadowColor: lightBlue, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 },
    },
    scanBracketLeft: {
        position: "absolute", left: 8, top: 14, bottom: 14, width: 22, borderColor: "rgba(85,167,252,0.53)",
        borderTopWidth: 1, borderBottomWidth: 1, borderLeftWidth: 1, borderTopLeftRadius: 12, borderBottomLeftRadius: 12,
    },
    scanBracketRight: {
        position: "absolute", right: 8, top: 14, bottom: 14, width: 22, borderColor: "rgba(85,167,252,0.53)",
        borderTopWidth: 1, borderBottomWidth: 1, borderRightWidth: 1, borderTopRightRadius: 12, borderBottomRightRadius: 12,
    },
    spark: { position: "absolute", width: 6, height: 6, borderRadius: 1.5, transform: [{ rotate: "45deg" }], backgroundColor: lightBlue },
    track: { position: "absolute", bottom: 0, height: 8, alignSelf: "center", justifyContent: "center" },
    trackLine: { height: 1, marginHorizontal: 4, backgroundColor: "rgba(85,167,252,0.36)" },
    trackEndpoint: { position: "absolute", width: 6, height: 6, borderWidth: 1, borderColor: lightBlue, borderRadius: 3 },
    trackGlow: { position: "absolute", right: -4, width: 14, height: 14, borderRadius: 7, backgroundColor: lightBlue },
    trackDot: { position: "absolute", left: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: lightBlue },
    syncRing: { position: "absolute", borderWidth: 1.5, borderColor: lightBlue, backgroundColor: "rgba(85,167,252,0.05)" },
    saveLayer: { position: "absolute", borderWidth: 1.5, borderColor: lightBlue, backgroundColor: "rgba(85,167,252,0.24)" },
});
