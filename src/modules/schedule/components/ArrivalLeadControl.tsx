import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "../../theme/ThemeContext";
import { arrivalLeadLabel, maxArrivalLead } from "../arrivalLead";

type Props = { minutes: number; onChange: (minutes: number) => void; disabled?: boolean };

export default function ArrivalLeadControl({ minutes, onChange, disabled }: Props) {
    const { colors } = useTheme();
    const { fontScale, width } = useWindowDimensions();
    const stacked = width < 360 || fontScale > 1.15;
    function step(delta: number) {
        const next = Math.max(0, Math.min(maxArrivalLead, minutes + delta));
        const unavailable = disabled || next === minutes || (Math.abs(delta) === 60 && next !== minutes + delta);
        const label = Math.abs(delta) === 60 ? "1시간" : "5분";
        return (
            <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${delta < 0 ? "줄이기" : "늘리기"}`}
                accessibilityValue={{ text: arrivalLeadLabel(minutes) }}
                disabled={unavailable} accessibilityState={{ disabled: unavailable }}
                onPress={() => onChange(next)}
                style={({ pressed }) => [styles.button, { opacity: unavailable ? 0.32 : pressed ? 0.55 : 1 }]}>
                <Ionicons accessible={false} name={delta < 0 ? "remove-outline" : "add-outline"} size={21} color={colors.textPrimary} />
            </Pressable>
        );
    }
    return (
        <View style={[styles.controls, stacked && styles.stacked]}>
            {[60, 5].map(unit => (
                <View key={unit} style={[styles.group, !stacked && styles.inline, { backgroundColor: colors.surface2 }]}>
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
    stacked: { flexDirection: "column" },
    group: { flexDirection: "row", alignItems: "center", borderRadius: 12 },
    inline: { flex: 1 },
    button: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
    value: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
});
