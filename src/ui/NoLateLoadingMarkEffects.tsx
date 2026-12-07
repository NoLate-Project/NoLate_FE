import React from "react";
import { Animated, StyleSheet, View } from "react-native";

type EffectProps = { size: number; phase: Animated.Value };
const reflectedBlue = "#55A7FC";
const trackBlue = "#2476FF";

function cardFace(size: number) {
    return {
        top: size * 0.025,
        bottom: size * 0.058,
        left: size * 0.043,
        right: size * 0.043,
        borderRadius: size * 0.28,
    };
}

export function CardShadow({ phase, size, lifts }: EffectProps & { lifts: boolean }) {
    const inputRange = [0, 0.08, 0.19, 0.32, 0.47, 0.63, 1];
    const opacity = lifts ? phase.interpolate({
        inputRange, outputRange: [0.59, 0.50, 0.36, 0.34, 0.48, 0.59, 0.59],
    }) : 0.46;
    const scaleX = lifts ? phase.interpolate({
        inputRange, outputRange: [1, 0.97, 0.83, 0.81, 0.94, 1, 1],
    }) : 1;

    return (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Animated.View
                testID="nolate-loading-shadow"
                style={[
                    styles.shadow,
                    { width: size * 0.78, height: size * 0.20, borderRadius: size * 0.10, opacity,
                        transform: [{ translateY: size * 0.38 }, { scaleX }] },
                ]}
            />
        </View>
    );
}

export function LoadingCardReflection({ phase, size }: EffectProps) {
    const translateX = phase.interpolate({
        inputRange: [0, 0.17, 0.30, 0.43, 0.63, 1],
        outputRange: [-size * 0.76, -size * 0.76, -size * 0.20, size * 0.39, size * 0.82, size * 0.82],
    });
    const opacity = phase.interpolate({
        inputRange: [0, 0.17, 0.28, 0.38, 0.58, 1], outputRange: [0, 0, 0.95, 0.74, 0, 0],
    });

    return (
        <View testID="nolate-loading-reflection" style={[styles.faceClip, cardFace(size)]}>
            <Animated.View style={[StyleSheet.absoluteFill, { opacity, transform: [{ translateX }] }]}>
                <View style={[StyleSheet.absoluteFill, styles.faceLight]} />
            </Animated.View>
        </View>
    );
}

export function AnalysisScan({ phase, size }: EffectProps) {
    const translateY = phase.interpolate({
        inputRange: [0, 0.08, 0.19, 0.65, 0.81, 1],
        outputRange: [0, 0, size * 0.16, size * 0.94, size * 1.16, size * 1.16],
    });
    const opacity = phase.interpolate({
        inputRange: [0, 0.08, 0.24, 0.63, 0.81, 1], outputRange: [0, 0, 1, 1, 0, 0],
    });

    return (
        <View testID="nolate-loading-scan" style={[styles.faceClip, cardFace(size)]}>
            <Animated.View style={[
                styles.scanBeam, { top: -size * 0.18, height: size * 0.34, opacity, transform: [{ translateY }] },
            ]} />
        </View>
    );
}

export function RouteTrail({ phase, size }: EffectProps) {
    const trackWidth = size * (size >= 58 ? 1.38 : 1.04);
    const travel = phase.interpolate({ inputRange: [0, 0.13, 0.76, 1], outputRange: [0, 0, trackWidth - 6, trackWidth - 6] });
    const opacity = phase.interpolate({ inputRange: [0, 0.12, 0.25, 0.75, 0.91, 1], outputRange: [0, 0, 1, 1, 0, 0] });
    const arrival = phase.interpolate({ inputRange: [0, 0.70, 0.78, 0.98, 1], outputRange: [0, 0, 0.70, 0, 0] });

    return (
        <View testID="nolate-loading-trail" style={[styles.track, { width: trackWidth }]}>
            <View style={styles.trackLine} />
            <View style={styles.trackStart} />
            <View style={styles.trackEndpoint} />
            <Animated.View style={[styles.trackArrival, { opacity: arrival }]} />
            <Animated.View style={[styles.trackRunner, { opacity, transform: [{ translateX: travel }] }]}>
                <View style={[styles.trackTail, { width: trackWidth * 0.29 }]} />
                <View style={styles.trackDot} />
            </Animated.View>
        </View>
    );
}

export function SyncRipples({ phase, size }: EffectProps) {
    const shape = { width: size * 0.92, height: size * 0.92, borderRadius: size * 0.26 };
    return (
        <View testID="nolate-loading-ripple" style={[StyleSheet.absoluteFill, styles.center]}>
            {[0.04, 0.32].map(start => {
                const end = start + 0.60;
                const opacity = phase.interpolate({ inputRange: [0, start, start + 0.15, end, 1], outputRange: [0, 0, 0.72, 0, 0] });
                const scale = phase.interpolate({ inputRange: [0, start, start + 0.18, end, 1], outputRange: [0.97, 0.97, 1.10, 1.48, 1.48] });
                return <Animated.View key={start} style={[styles.syncEcho, shape, { opacity, transform: [{ scale }] }]} />;
            })}
        </View>
    );
}

export function SaveLayers({ phase, size }: EffectProps) {
    const inputRange = [0, 0.17, 0.34, 0.49, 0.64, 1];
    const opacity = phase.interpolate({ inputRange, outputRange: [0, 0.68, 1, 1, 0, 0] });
    const front = phase.interpolate({ inputRange, outputRange: [0, size * 0.14, size * 0.19, size * 0.13, 0, 0] });
    const back = phase.interpolate({ inputRange, outputRange: [0, size * 0.21, size * 0.26, size * 0.16, 0, 0] });
    const frontTilt = phase.interpolate({ inputRange, outputRange: ["0deg", "-5deg", "-8deg", "-4deg", "0deg", "0deg"] });
    const backTilt = phase.interpolate({ inputRange, outputRange: ["0deg", "6deg", "9deg", "5deg", "0deg", "0deg"] });
    const shape = { width: size * 0.88, height: size * 0.86, borderRadius: size * 0.24 };

    return (
        <View testID="nolate-loading-stack" style={[StyleSheet.absoluteFill, styles.center]}>
            <Animated.View style={[styles.saveLayer, styles.backLayer, shape, { opacity, transform: [{ translateY: back }, { rotate: backTilt }, { scale: 0.91 }] }]} />
            <Animated.View style={[styles.saveLayer, styles.frontLayer, shape, { opacity, transform: [{ translateY: front }, { rotate: frontTilt }] }]} />
        </View>
    );
}

const styles = StyleSheet.create({
    center: { alignItems: "center", justifyContent: "center" },
    shadow: {
        position: "absolute", backgroundColor: "rgba(26,85,168,0.22)",
        shadowColor: "#1758C8", shadowOffset: { width: 0, height: 9 }, shadowOpacity: 0.46, shadowRadius: 16,
    },
    faceClip: { position: "absolute", overflow: "hidden" },
    faceLight: {
        experimental_backgroundImage: "linear-gradient(116deg, transparent 22%, rgba(113,206,255,0.08) 32%, rgba(202,241,255,0.24) 44%, rgba(255,255,255,0.47) 48%, rgba(178,230,255,0.10) 52%, transparent 66%)",
    },
    scanBeam: {
        position: "absolute", left: 0, right: 0,
        experimental_backgroundImage: "linear-gradient(180deg, transparent 0%, rgba(111,204,255,0.09) 27%, rgba(142,216,255,0.28) 53%, rgba(235,250,255,0.50) 57%, rgba(155,223,255,0.14) 64%, transparent 90%)",
    },
    track: { position: "absolute", bottom: 0, height: 8, alignSelf: "center", justifyContent: "center", overflow: "hidden" },
    trackLine: { height: 2, marginHorizontal: 3, borderRadius: 1, backgroundColor: "rgba(36,118,255,0.20)" },
    trackStart: { position: "absolute", left: 0, width: 5, height: 5, borderRadius: 2.5, backgroundColor: "rgba(36,118,255,0.47)" },
    trackEndpoint: { position: "absolute", right: 0, width: 6, height: 6, borderWidth: 1, borderColor: trackBlue, borderRadius: 3 },
    trackArrival: { position: "absolute", right: 0, width: 6, height: 6, borderRadius: 3, backgroundColor: trackBlue },
    trackRunner: { position: "absolute", left: 0, width: 6, height: 6, justifyContent: "center" },
    trackTail: {
        position: "absolute", right: 3, height: 3, borderRadius: 1.5,
        experimental_backgroundImage: "linear-gradient(90deg, rgba(36,118,255,0), rgba(36,118,255,0.88))",
    },
    trackDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: trackBlue },
    syncEcho: { position: "absolute", borderWidth: 1, borderColor: reflectedBlue },
    saveLayer: { position: "absolute", borderWidth: 1, borderColor: "rgba(122,195,255,0.70)" },
    frontLayer: {
        backgroundColor: "#2D80EB",
        experimental_backgroundImage: "linear-gradient(155deg, #73BFFF, #2167CE 82%)",
    },
    backLayer: {
        backgroundColor: "#1A54AD",
        experimental_backgroundImage: "linear-gradient(155deg, #629FE7, #173D87 82%)",
    },
});
