import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { getAuthMember } from "../../../auth/authStorage";
import { useTheme } from "../../../theme/ThemeContext";
import { arrivalLeadLabel } from "../../arrivalLead";
import { readArrivalLeadPreference, readCategoryArrivalLead, saveCategoryArrivalLead } from "../../arrivalLeadPreference";
import { isCategoryAvailableForScheduleCreation } from "../../calendarScope";
import { getWritableScheduleCategories } from "../../categoryPermissions";
import type { ScheduleCategory } from "../../types";
import ArrivalLeadControl from "../ArrivalLeadControl";

type Preferences = { memberId: number; fallback: number; values: Map<string, number | undefined> };

export function useCategoryArrivalSettings(categories: ScheduleCategory[]) {
    const [preferences, setPreferences] = useState<Preferences>();
    const [expandedId, setExpandedId] = useState<string>();
    const [loadFailed, setLoadFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const [saving, setSaving] = useState(false);
    const trigger = useRef<View>(null);

    useEffect(() => {
        let active = true;
        async function load() {
            const memberId = (await getAuthMember())?.id;
            if (!memberId) throw new Error("Missing member");
            const fallback = await readArrivalLeadPreference(memberId);
            const entries = await Promise.all(categories.map(async ({ id }) =>
                [id, await readCategoryArrivalLead(memberId, id)] as const));
            if (active) setPreferences({ memberId, fallback, values: new Map(entries) });
        }
        setLoadFailed(false);
        if (categories.length) load().catch(() => { if (active) setLoadFailed(true); });
        return () => { active = false; };
    }, [categories, retry]);

    function toggle(id: string) {
        if (!saving) setExpandedId(current => current === id ? undefined : id);
    }

    async function save(id: string, minutes: number | null) {
        if (!preferences) return;
        const button = trigger.current;
        setSaving(true);
        try {
            await saveCategoryArrivalLead(preferences.memberId, id, minutes);
            setPreferences(current => current && { ...current, values: new Map(current.values).set(id, minutes ?? undefined) });
            setExpandedId(undefined);
            requestAnimationFrame(() => { if (button) AccessibilityInfo.sendAccessibilityEvent?.(button, "focus"); });
        } finally {
            setSaving(false);
        }
    }

    return { preferences, expandedId, toggle, save, saving, trigger, loadFailed, retry: () => setRetry(n => n + 1) };
}

type Settings = ReturnType<typeof useCategoryArrivalSettings>;

export function CategoryArrivalEditor({ settings }: { settings: Settings }) {
    const { colors, mode } = useTheme();
    const stacked = useWindowDimensions().fontScale > 1.2;
    const { expandedId: id, preferences, saving, loadFailed } = settings;
    const [draft, setDraft] = useState<number>();
    const [saveFailed, setSaveFailed] = useState(false);
    const savingRef = useRef(false);
    const secondary = { color: colors.textSecondary };
    const accent = { color: mode === "dark" ? "#ADCFFF" : "#174DAB" };
    if (!id) return null;
    if (!preferences || loadFailed) return (
        <View>
            <Text style={[styles.hint, secondary]}>{loadFailed ? "도착 여유시간을 불러오지 못했어요." : "설정을 불러오는 중이에요."}</Text>
            {loadFailed && <Pressable accessibilityRole="button" onPress={settings.retry} style={styles.action}>
                <Text style={[styles.actionLabel, accent]}>다시 시도</Text>
            </Pressable>}
        </View>
    );
    const custom = preferences.values.get(id);
    const minutes = draft ?? custom ?? preferences.fallback;
    async function save(value: number | null) {
        if (!id || savingRef.current) return;
        savingRef.current = true;
        setSaveFailed(false);
        try {
            await settings.save(id, value);
        } catch {
            setSaveFailed(true);
        } finally {
            savingRef.current = false;
        }
    }

    return (
        <View>
            <ArrivalLeadControl minutes={minutes} disabled={saving} onChange={setDraft} />
            {saveFailed && <Text accessibilityRole="alert" style={[styles.hint, { color: colors.textPrimary }]}>저장하지 못했어요. 다시 시도해 주세요.</Text>}
            <View style={[styles.actions, stacked && styles.stacked]}>
                {custom !== undefined && <Pressable accessibilityRole="button" accessibilityLabel="앱 기본값 사용"
                    accessibilityValue={{ text: arrivalLeadLabel(preferences.fallback) }}
                    accessibilityState={{ disabled: saving, busy: saving }} disabled={saving}
                    onPress={() => save(null)} style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                    <Text style={[styles.value, secondary]}>앱 기본값 사용 · {arrivalLeadLabel(preferences.fallback)}</Text>
                </Pressable>}
                <Pressable accessibilityRole="button" accessibilityLabel="도착 여유시간 저장"
                    accessibilityState={{ disabled: saving, busy: saving }} disabled={saving}
                    onPress={() => save(minutes)} style={({ pressed }) => [styles.action, styles.save, { opacity: pressed ? 0.6 : 1 }]}>
                    <Text style={[styles.actionLabel, accent]}>{saving ? "저장 중" : "저장"}</Text>
                </Pressable>
            </View>
        </View>
    );
}

type Props = {
    calendars: ScheduleCalendar[];
    categories: ScheduleCategory[];
    scope?: number | null;
};

export default function CategoryArrivalSettings({ calendars, categories, scope }: Props) {
    const { colors } = useTheme();
    const stacked = useWindowDimensions().fontScale > 1.2;
    const groups = useMemo(() => {
        const joined = new Set(calendars.map(calendar => calendar.id));
        const writable = getWritableScheduleCategories(categories);
        const targets = [{ id: null, title: "개인 일정" }, ...calendars.filter(calendar => calendar.myRole !== "VIEWER")];
        return targets.filter(target => scope === undefined || scope === target.id)
            .map(({ id, title }) => ({
                id, title,
                rows: writable.filter(category => isCategoryAvailableForScheduleCreation(category, id ?? "personal", joined)),
            })).filter(group => group.rows.length > 0);
    }, [calendars, categories, scope]);
    const rows = useMemo(() => groups.flatMap(group => group.rows), [groups]);
    const settings = useCategoryArrivalSettings(rows);
    const { expandedId, preferences, saving } = settings;
    const secondary = { color: colors.textSecondary };
    return (
        <ScrollView contentContainerStyle={styles.list}>
            <Text style={[styles.hint, secondary]}>{rows.length
                ? "새 일정에 적용돼요. 일정마다 바꿀 수 있어요."
                : "일정을 추가할 수 있는 카테고리가 없어요."}</Text>
            {groups.map(group => (
                <View key={group.id ?? "personal"}>
                    <Text accessibilityRole="header" style={[styles.group, secondary]}>{group.title}</Text>
                    {group.rows.map(({ id, title, color }) => {
                        const custom = preferences?.values.get(id);
                        const expanded = expandedId === id;
                        const label = preferences && !settings.loadFailed
                            ? (custom === undefined ? "앱 기본값 · " : "") + arrivalLeadLabel(custom ?? preferences.fallback)
                            : undefined;
                        return (
                            <View key={id} style={[styles.item, { borderColor: colors.border }]}>
                                <Pressable ref={expanded ? settings.trigger : undefined} accessibilityRole="button"
                                    accessibilityLabel={`${title} 도착 여유시간`} accessibilityValue={{ text: label }}
                                    accessibilityState={{ expanded, disabled: saving }} disabled={saving} onPress={() => settings.toggle(id)}
                                    style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
                                    <View style={[styles.dot, { backgroundColor: color }]} />
                                    <View style={[styles.copy, stacked && styles.stacked]}>
                                        <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
                                        {!expanded && label && <Text style={[styles.value, secondary]}>{label}</Text>}
                                    </View>
                                    <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "settings-outline"} size={19} color={colors.textSecondary} />
                                </Pressable>
                                {expanded && <CategoryArrivalEditor settings={settings} />}
                            </View>
                        );
                    })}
                </View>
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    list: { paddingBottom: 8 },
    hint: { fontSize: 14, lineHeight: 21, paddingVertical: 8 },
    group: { fontSize: 14, fontWeight: "600", marginTop: 16, marginBottom: 2 },
    item: { borderBottomWidth: StyleSheet.hairlineWidth },
    row: { flexDirection: "row", alignItems: "center", minHeight: 60, gap: 10, paddingVertical: 12 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    copy: { flex: 1, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "space-between" },
    title: { flexShrink: 1, fontSize: 16, fontWeight: "600" },
    value: { fontSize: 15, flexShrink: 1 },
    actions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
    action: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
    save: { marginLeft: "auto" },
    actionLabel: { fontSize: 16, fontWeight: "600" },
    stacked: { flexDirection: "column", alignItems: "flex-start", gap: 4 },
});
