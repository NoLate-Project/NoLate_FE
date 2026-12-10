import { Ionicons } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import ProfileMenuRow from "./ProfileMenuRow";
import { useTheme, type ThemePreference } from "../theme/ThemeContext";
import { actions } from "../theme/actions";
import { typography } from "../theme/typography";

const themeNames = { system: "시스템", light: "라이트", dark: "다크" } satisfies Record<ThemePreference, string>;
const themeOptions = Object.keys(themeNames) as ThemePreference[];

function Choice({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
    const { colors, mode } = useTheme();
    const ink = checked ? actions[mode].accent : colors.textPrimary;
    return <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked }}
        onPress={onPress} style={({ pressed }) => [styles.choice, { opacity: pressed ? 0.65 : 1 }]}>
        <Text style={[styles.choiceLabel, checked && styles.checkedLabel, { color: ink }]}>{label}</Text>
        {checked && <Ionicons accessible={false} name="checkmark-outline" size={21} color={ink} />}
    </Pressable>;
}

export default function ProfileAppSettings({ defaultOriginName, placesRef, onOpenPlaces }: {
    defaultOriginName?: string | null; placesRef: React.RefObject<View | null>; onOpenPlaces: () => void;
}) {
    const { colors, mode, preference, setPreference } = useTheme();
    const panelColor = mode === "dark" ? colors.surface2 : colors.surface;
    const { fontScale } = useWindowDimensions();
    const [themeExpanded, setThemeExpanded] = useState(false);
    const themeRef = useRef<View>(null);

    function chooseTheme(option: ThemePreference) {
        setPreference(option);
        setThemeExpanded(false);
        requestAnimationFrame(() => {
            if (themeRef.current) AccessibilityInfo.sendAccessibilityEvent?.(themeRef.current, "focus");
        });
    }

    return <View key={fontScale}>
        <ProfileMenuRow icon="location-outline" title="내 장소" label="내 장소 관리" value={defaultOriginName?.trim() ? `기본 출발지 · ${defaultOriginName.trim()}` : "기본 출발지와 즐겨찾기"} buttonRef={placesRef}
            hint="기본 출발지와 즐겨찾기 카테고리를 관리합니다" onPress={() => { setThemeExpanded(false); onOpenPlaces(); }} />
        <ProfileMenuRow icon="contrast-outline" title="화면 테마" value={themeNames[preference]} buttonRef={themeRef} expanded={themeExpanded}
            onPress={() => setThemeExpanded(current => !current)} />
        {themeExpanded && <View accessibilityRole="radiogroup" accessibilityLabel="화면 테마 선택"
            style={[styles.panel, { backgroundColor: panelColor }]}>
            {themeOptions.map(option => <Choice key={option} label={themeNames[option]} checked={preference === option}
                onPress={() => chooseTheme(option)} />)}
        </View>}
    </View>;
}

const styles = StyleSheet.create({
    panel: { marginVertical: 8, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 4 },
    choice: { minHeight: 48, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    choiceLabel: { ...typography.body, flexShrink: 1 },
    checkedLabel: { fontWeight: "700" },
});
