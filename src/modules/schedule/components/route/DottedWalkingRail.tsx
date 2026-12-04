import React, { useState } from "react";
import { StyleSheet, View } from "react-native";

const DOT_SIZE = 5;
const DOT_GAP = 6;

export function DottedWalkingRail({ color, compact = false }: { color: string; compact?: boolean }) {
    const [height, setHeight] = useState(0);
    const size = compact ? 4 : DOT_SIZE;
    const gap = compact ? 5 : DOT_GAP;
    const count = Math.floor((height + gap) / (size + gap));
    return (
        <View
            pointerEvents="none"
            style={[styles.rail, { gap }, compact && styles.centered]}
            onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
        >
            {Array.from({ length: count }, (_, index) => (
                <View key={index} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    rail: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
    },
    centered: {
        justifyContent: "center",
    },
});
