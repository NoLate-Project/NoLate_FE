import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { typography } from "../theme/typography";

type Props = {
    title: string;
    icon: React.ComponentProps<typeof Ionicons>["name"];
    value?: string;
    label?: string;
    hint?: string;
    role?: "button" | "link";
    expanded?: boolean;
    last?: boolean;
    buttonRef?: React.Ref<View>;
    onPress: () => void;
};

export default function ProfileMenuRow({
    title, icon, value, label, hint, role = "button", expanded, last, buttonRef, onPress,
}: Props) {
    const { colors } = useTheme();
    const { width, fontScale } = useWindowDimensions();
    const stacked = width < 370 || fontScale > 1.15;
    return (
        <Pressable ref={buttonRef} accessibilityRole={role} accessibilityLabel={label ?? title}
            accessibilityValue={value ? { text: value } : undefined} accessibilityHint={hint}
            accessibilityState={{ expanded }} onPress={onPress}
            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons accessible={false} name={icon} size={20} color={colors.textSecondary} />
            <View style={[styles.content, !last && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                <View style={[styles.copy, stacked && styles.stacked]}>
                    <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
                    {!!value && <Text style={[styles.value, stacked && styles.left, { color: colors.textSecondary }]}>{value}</Text>}
                </View>
                <Ionicons accessible={false} size={17} color={colors.textSecondary}
                    name={expanded === undefined ? "chevron-forward-outline" : expanded ? "chevron-up-outline" : "chevron-down-outline"} />
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    content: { flex: 1, minHeight: 56, flexDirection: "row", gap: 8, alignItems: "center", paddingVertical: 13 },
    copy: { flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
    stacked: { flexDirection: "column", alignItems: "flex-start", gap: 4 },
    title: { ...typography.body, flexShrink: 1 },
    value: { ...typography.label, flexShrink: 1, textAlign: "right" },
    left: { textAlign: "left" },
});
