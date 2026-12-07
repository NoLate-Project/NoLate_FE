import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

import ScheduleOptionRow from "../../modules/schedule/components/form/ScheduleOptionRow";
import { useTheme } from "../../modules/theme/ThemeContext";

type Props = {
    kind: "캘린더" | "카테고리";
    expanded: boolean;
    onToggle: () => void;
    title: string;
    onTitleChange: (value: string) => void;
    color: string;
    colorName: string;
    renderPalette: (close: () => void) => React.ReactNode;
    scope?: { label: string; render: (close: () => void) => React.ReactNode };
    busy: boolean;
    saving: boolean;
    onCreate: () => void;
};

const enter = FadeIn.duration(160).reduceMotion(ReduceMotion.System);

/** 생성 초안은 부모가 보존한다. 색상과 공유 범위는 한 번에 하나씩 펼친다. */
export default function CalendarItemCreator(props: Props) {
    const { colors, mode } = useTheme();
    const { kind, expanded, onToggle, busy } = props;
    const accent = mode === "dark" ? "#9FC8FF" : "#185ACC";
    return (
        <View>
            <Pressable accessibilityRole="button" accessibilityLabel={`새 ${kind} 만들기`}
                accessibilityState={{ expanded, disabled: busy }} disabled={busy}
                onPress={() => { Keyboard.dismiss(); onToggle(); }}
                style={({ pressed }) => [styles.trigger, { backgroundColor: colors.surface, borderColor: colors.border },
                    pressed && styles.pressed]}>
                <Ionicons accessible={false} name="add-circle-outline" size={21} color={accent} />
                <Text style={[styles.title, { color: colors.textPrimary }]}>{`새 ${kind} 만들기`}</Text>
                <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={17} color={colors.textSecondary} />
            </Pressable>
            {expanded && <CreationFields {...props} />}
        </View>
    );
}

function CreationFields({ kind, title, onTitleChange, color, colorName, renderPalette, scope, busy, saving, onCreate }: Props) {
    const { colors, mode } = useTheme();
    const [panel, setPanel] = useState<"color" | "scope" | null>(null);
    const stacked = useWindowDimensions().width < 350;
    const muted = mode === "dark" ? "#AEAEB2" : "#595961";
    const disabled = !title.trim() || busy;
    const close = () => setPanel(null);
    return (
        <Animated.View entering={enter} style={styles.form}>
            <View style={[styles.nameRow, stacked && styles.stack, { backgroundColor: colors.surface2 }]}>
                <TextInput accessibilityLabel={`새 ${kind} 이름`} value={title} editable={!busy}
                    textContentType="none" autoComplete="off" secureTextEntry={false}
                    onChangeText={onTitleChange} placeholder={`${kind} 이름`} placeholderTextColor={muted}
                    maxLength={80} maxFontSizeMultiplier={1.8} returnKeyType="done" onFocus={close}
                    onSubmitEditing={() => { if (!disabled) onCreate(); }}
                    style={[styles.input, !stacked && styles.fill, { color: colors.textPrimary }]} />
                {!stacked && <View style={[styles.divider, { backgroundColor: colors.inputBorder }]} />}
                <Pressable accessibilityRole="button" accessibilityLabel="표시 색상" accessibilityValue={{ text: colorName }}
                    accessibilityState={{ expanded: panel === "color", disabled: busy }} disabled={busy}
                    onPress={() => { Keyboard.dismiss(); setPanel(panel === "color" ? null : "color"); }}
                    style={({ pressed }) => [styles.color, pressed && styles.pressed]}>
                    <View style={[styles.dot, { backgroundColor: color }]} />
                    <Text style={[styles.colorName, { color: colors.textPrimary }]}>{colorName}</Text>
                    <Ionicons accessible={false} name={panel === "color" ? "chevron-up-outline" : "chevron-down-outline"} size={15} color={muted} />
                </Pressable>
            </View>
            {panel === "color" && <View style={styles.palette}>{renderPalette(close)}</View>}
            {scope && <ScheduleOptionRow label="공유 범위" value={scope.label} expanded={panel === "scope"} disabled={busy}
                onToggle={() => setPanel(panel === "scope" ? null : "scope")}>
                {scope.render(close)}
            </ScheduleOptionRow>}
            <Pressable accessibilityRole="button" accessibilityLabel={kind === "캘린더" ? "공유 캘린더 추가" : "카테고리 추가"}
                accessibilityState={{ disabled, busy: saving }} disabled={disabled} onPress={onCreate}
                style={({ pressed }) => [styles.action, { backgroundColor: disabled ? colors.surface2 : mode === "dark" ? "#AACBFF" : "#205CC6" },
                    pressed && styles.pressed]}>
                <Text style={[styles.actionLabel, { color: disabled ? muted : mode === "dark" ? "#102644" : "#FFFFFF" }]}>
                    {saving ? "만드는 중" : "만들기"}
                </Text>
            </Pressable>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    trigger: { minHeight: 48, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, gap: 8,
        paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center" },
    title: { flex: 1, fontSize: 15, fontWeight: "600" },
    form: { paddingTop: 12 },
    nameRow: { flexDirection: "row", alignItems: "center", borderRadius: 12, minHeight: 52 },
    stack: { flexDirection: "column", alignItems: "stretch" },
    fill: { flex: 1, minWidth: 0 },
    input: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, fontWeight: "500" },
    divider: { width: StyleSheet.hairlineWidth, height: 20 },
    color: { flexDirection: "row", alignItems: "center", minHeight: 48, gap: 6, paddingHorizontal: 12 },
    dot: { width: 12, height: 12, borderRadius: 6 },
    colorName: { fontSize: 14, fontWeight: "500" },
    palette: { paddingTop: 8 },
    action: { marginTop: 12, minHeight: 48, paddingVertical: 10, alignItems: "center", justifyContent: "center", borderRadius: 12 },
    actionLabel: { fontSize: 15, fontWeight: "700" },
    pressed: { opacity: 0.63 },
});
