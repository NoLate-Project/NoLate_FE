import { typography } from "../../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";

type Props = {
    label: string;
    value: string;
    expanded: boolean;
    onToggle: () => void;
    disabled?: boolean;
    children: React.ReactNode;
};

/** 현재 선택은 접어도 보이고, 다른 선택지는 행을 열었을 때만 표시한다. */
export default function ScheduleOptionRow({ label, value, expanded, onToggle, disabled = false, children }: Props) {
    const { colors, mode } = useTheme();
    const muted = mode === "dark" ? "#AEAEB2" : "#595961";
    return (
        <View>
            <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{ text: value }}
                accessibilityState={{ expanded, disabled }} disabled={disabled}
                onPress={() => { Keyboard.dismiss(); onToggle(); }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={styles.copy}>
                    <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
                    <Text lineBreakStrategyIOS="hangul-word" style={[styles.value, { color: muted }]}>{value}</Text>
                </View>
                <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={16} color={muted} />
            </Pressable>
            {expanded && <View style={styles.options}>{children}</View>}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
    copy: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    label: typography.value,
    value: { ...typography.body, flexShrink: 1 },
    options: { paddingBottom: 12 },
    pressed: { opacity: 0.6 },
});
