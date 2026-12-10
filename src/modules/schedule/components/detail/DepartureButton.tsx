import { typography } from "../../../theme/typography";
import { actions } from "../../../theme/actions";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";

export type DepartureAction = {
    shared: boolean;
    pending: boolean;
    failed: boolean;
    onPress: () => void;
};

export function DepartureButton({ shared, pending, failed, onPress, disabled }: DepartureAction & { disabled?: boolean }) {
    const { mode } = useTheme();
    const dark = mode === "dark";
    const blue = actions[mode].accent;
    const label = pending ? "출발 기록 중" : failed ? "출발 기록 재시도" : shared ? "참여자에게 출발 알리기" : "출발했어요";
    const hint = shared ? "참여자에게 내 출발을 알리고 남은 출발 알림을 끕니다." : "출발 시각을 기록하고 남은 출발 알림을 끕니다.";
    const blocked = pending || !!disabled;
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}
            accessibilityState={{ busy: pending, disabled: blocked }} disabled={blocked} onPress={onPress}
            style={({ pressed }) => [styles.button, { opacity: blocked ? 0.65 : 1, backgroundColor: dark
                ? (pressed ? "#243C63" : actions.dark.selected)
                : (pressed ? "#DFEAFF" : actions.light.selected) }]}>
            <Ionicons name={failed ? "refresh-outline" : shared ? "people-outline" : "checkmark-circle-outline"}
                color={blue} size={20} accessible={false} importantForAccessibility="no" />
            <Text accessibilityLiveRegion="polite" style={[styles.label, { color: blue }]}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: { minHeight: 52, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14, flexDirection: "row",
        alignItems: "center", justifyContent: "center", gap: 8 },
    label: { ...typography.action, flexShrink: 1, textAlign: "center" },
});
