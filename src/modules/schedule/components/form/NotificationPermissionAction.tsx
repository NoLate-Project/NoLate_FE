import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { typography } from "../../../theme/typography";
import { useScheduleFormGroup } from "./ScheduleFormGroup";

type Props = {
    action: "requestNotification" | "openSetting";
    busy: boolean;
    hint: string;
    onPress: () => void;
    reminder?: boolean;
};

export default function NotificationPermissionAction({ action, busy, hint, onPress, reminder }: Props) {
    const { accent } = useScheduleFormGroup();
    const request = action === "requestNotification";
    return (
        <Pressable
            testID={reminder ? "start-reminder-permission-action" : "notification-permission-action"}
            accessibilityRole="button"
            accessibilityLabel={request ? "출발 알림 허용" : reminder ? "일정 알림 설정 열기" : "NoLate 알림 설정 열기"}
            accessibilityHint={hint}
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            onPress={onPress}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
            <Text style={[styles.label, { color: accent }]}>
                {busy ? "확인 중" : request ? "알림 허용" : "설정에서 허용"}
            </Text>
            {!request && <Ionicons name="open-outline" accessible={false} size={16} color={accent} />}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    action: {
        flexDirection: "row", alignItems: "center", justifyContent: "flex-end",
        minHeight: 48, gap: 4, maxWidth: "54%", paddingVertical: 8, marginLeft: "auto",
    },
    label: { ...typography.control, flexShrink: 1 },
    pressed: { opacity: 0.68 },
});
