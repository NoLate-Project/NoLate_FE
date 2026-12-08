import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "../../theme/ThemeContext";
import { arrivalLeadLabel, maxArrivalLead } from "../arrivalLead";

type Props = {
    minutes: number;
    onChange: (minutes: number) => void;
    disabled?: boolean;
    variant?: "category" | "schedule" | "preview" | "inline";
};

export default function ArrivalLeadControl({ minutes, onChange, disabled, variant = "category" }: Props) {
    const { colors, mode } = useTheme();
    const inline = variant === "inline";
    const buttonColor = inline ? (mode === "dark" ? "#9FC8FF" : "#185ACC") : colors.textPrimary;
    const backgroundColor = inline ? "transparent" : variant === "preview" ? colors.surface : colors.surface2;
    const { fontScale, width } = useWindowDimensions();
    const stacked = width < 360 || fontScale > 1.15;
    const joined = variant !== "category" && !stacked;
    function step(delta: number) {
        const next = Math.max(0, Math.min(maxArrivalLead, minutes + delta));
        const unavailable = disabled || next === minutes || (Math.abs(delta) === 60 && next !== minutes + delta);
        const label = Math.abs(delta) === 60 ? "1시간" : "5분";
        return (
            <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${delta < 0 ? "줄이기" : "늘리기"}`}
                accessibilityValue={{ text: arrivalLeadLabel(minutes) }}
                accessibilityHint={variant === "category" ? undefined : delta > 0 ? "도착 목표가 앞당겨져요." : "도착 목표가 늦춰져요."}
                disabled={unavailable} accessibilityState={{ disabled: unavailable }}
                onPress={() => onChange(next)}
                style={({ pressed }) => [styles.button, { opacity: unavailable ? 0.32 : pressed ? 0.55 : 1 }]}>
                <Ionicons accessible={false} name={delta < 0 ? "remove-outline" : "add-outline"} size={21} color={buttonColor} />
            </Pressable>
        );
    }
    return (
        <View style={[styles.controls, stacked && styles.stacked, joined && styles.joined]}>
            {[60, 5].map(unit => (
                <View key={unit} style={[styles.group, !stacked && styles.inline, !joined && styles.separate,
                    { backgroundColor }]}>
                    {joined && unit === 5 && <View style={[styles.divider, { backgroundColor: colors.inputBorder }]} />}
                    {step(-unit)}
                    <Text accessibilityLiveRegion="polite" style={[styles.value, { color: colors.textPrimary }]}>
                        {unit === 60 ? `${Math.floor(minutes / 60)}시간` : `${minutes % 60}분`}
                    </Text>
                    {step(unit)}
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    controls: { flexDirection: "row", gap: 8 },
    joined: { gap: 0, borderRadius: 12, overflow: "hidden" },
    separate: { borderRadius: 12 },
    divider: { width: 1, height: 20 },
    stacked: { flexDirection: "column" },
    group: { flexDirection: "row", alignItems: "center" },
    inline: { flex: 1 },
    button: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
    value: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
