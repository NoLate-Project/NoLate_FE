import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Alert, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { arrivalLeadOptions } from "../schedule/arrivalLead";
import { readArrivalLeadPreference, saveArrivalLeadPreference } from "../schedule/arrivalLeadPreference";
import { useTheme, type ThemePreference } from "../theme/ThemeContext";
import { typography } from "../theme/typography";

type Setting = "arrival" | "theme";
const themeNames = { system: "시스템", light: "라이트", dark: "다크" } satisfies Record<ThemePreference, string>;
const themeOptions = Object.keys(themeNames) as ThemePreference[];
const leadName = (minutes: number) => minutes === 0 ? "약속 시간" : `${minutes}분 전`;

type RowProps = {
    title: string;
    value?: string;
    label?: string;
    hint?: string;
    expanded?: boolean;
    disabled?: boolean;
    buttonRef: React.RefObject<View | null>;
    onPress: () => void;
};

function SettingRow({ title, value, label, hint, expanded, disabled, buttonRef, onPress }: RowProps) {
    const { colors } = useTheme();
    const stacked = useWindowDimensions().fontScale > 1.35;
    return <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={label ?? title}
        accessibilityValue={value ? { text: value } : undefined} accessibilityHint={hint}
        accessibilityState={{ expanded, disabled }} disabled={disabled} onPress={onPress}
        style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.65 : 1 }]}>
        <View style={[styles.rowContent, stacked && styles.stacked]}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
            {value ? <Text style={[styles.value, { color: colors.textSecondary }]}>{value}</Text> : null}
        </View>
        <Ionicons accessible={false} name={expanded === undefined ? "chevron-forward-outline" : expanded ? "chevron-up-outline" : "chevron-down-outline"}
            size={17} color={colors.textSecondary} />
    </Pressable>;
}

function Choice({ label, checked, onPress, disabled }: { label: string; checked: boolean; disabled?: boolean; onPress: () => void }) {
    const { colors, mode } = useTheme();
    const ink = checked ? (mode === "dark" ? "#ADCFFF" : "#174DAB") : colors.textPrimary;
    return <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked, disabled }}
        onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.choice, { opacity: pressed ? 0.65 : 1 }]}>
        <Text style={[styles.choiceLabel, checked && styles.checkedLabel, { color: ink }]}>{label}</Text>
        {checked && <Ionicons accessible={false} name="checkmark-outline" size={21} color={ink} />}
    </Pressable>;
}

export default function ProfileAppSettings({ memberId, defaultOriginName, placesRef, onOpenPlaces }: {
    memberId?: number; defaultOriginName?: string | null; placesRef: React.RefObject<View | null>; onOpenPlaces: () => void;
}) {
    const { colors, mode, preference, setPreference } = useTheme();
    const panelColor = mode === "dark" ? colors.surface : colors.surface2;
    const { fontScale } = useWindowDimensions();
    const [expanded, setExpanded] = useState<Setting>();
    const [lead, setLead] = useState<number>();
    const [saving, setSaving] = useState(false);
    const arrivalRef = useRef<View>(null);
    const themeRef = useRef<View>(null);
    useEffect(() => {
        let active = true;
        if (memberId) void readArrivalLeadPreference(memberId).then(value => { if (active) setLead(value); });
        return () => { active = false; };
    }, [memberId]);

    function closeSelection(ref: React.RefObject<View | null>) {
        setExpanded(undefined);
        requestAnimationFrame(() => { if (ref.current) AccessibilityInfo.sendAccessibilityEvent?.(ref.current, "focus"); });
    }
    async function selectLead(minutes: (typeof arrivalLeadOptions)[number]) {
        if (!memberId || saving) return;
        if (minutes === lead) { closeSelection(arrivalRef); return; }
        setSaving(true);
        try {
            await saveArrivalLeadPreference(memberId, minutes);
            setLead(minutes);
            closeSelection(arrivalRef);
        } catch {
            Alert.alert("설정을 저장하지 못했어요", "다시 선택해 주세요.");
        } finally {
            setSaving(false);
        }
    }
    return <View key={fontScale}>
        {memberId ? <>
            <SettingRow title="도착 여유시간" value={lead === undefined ? undefined : leadName(lead)} buttonRef={arrivalRef}
                expanded={expanded === "arrival"} disabled={saving || lead === undefined} onPress={() => setExpanded(expanded === "arrival" ? undefined : "arrival")} />
            {expanded === "arrival" && <View style={[styles.panel, { backgroundColor: panelColor }]}>
                <Text style={[styles.hint, { color: colors.textSecondary }]}>새 대중교통·자차 일정에 적용돼요.</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel="도착 여유시간 선택">
                    {arrivalLeadOptions.map(minutes => <Choice key={minutes} label={leadName(minutes)} checked={minutes === lead}
                        disabled={saving} onPress={() => void selectLead(minutes)} />)}
                </View>
            </View>}
        </> : null}
        <SettingRow title="내 장소" label="내 장소 관리" value={defaultOriginName ?? undefined} buttonRef={placesRef}
            hint="기본주소와 즐겨찾기 카테고리를 관리합니다" disabled={saving} onPress={onOpenPlaces} />
        <SettingRow title="화면 테마" value={themeNames[preference]} buttonRef={themeRef} expanded={expanded === "theme"}
            disabled={saving} onPress={() => setExpanded(expanded === "theme" ? undefined : "theme")} />
        {expanded === "theme" && <View accessibilityRole="radiogroup" accessibilityLabel="화면 테마 선택"
            style={[styles.panel, { backgroundColor: panelColor }]}>
            {themeOptions.map(option => <Choice key={option} label={themeNames[option]} checked={preference === option}
                onPress={() => { setPreference(option); closeSelection(themeRef); }} />)}
        </View>}
    </View>;
}

const styles = StyleSheet.create({
    row: { flexDirection: "row", gap: 10, alignItems: "center", minHeight: 52, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
    rowContent: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    stacked: { flexDirection: "column", alignItems: "flex-start", gap: 4 },
    title: { ...typography.body, flexShrink: 1 },
    value: { ...typography.body, flexShrink: 1 },
    panel: { marginVertical: 8, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 4 },
    hint: { ...typography.caption, marginTop: 10, marginBottom: 4 },
    choice: { minHeight: 48, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    choiceLabel: { ...typography.body, flexShrink: 1 },
    checkedLabel: { fontWeight: "700" },
});
