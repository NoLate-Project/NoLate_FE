import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { getAuthMember } from "../../../auth/authStorage";
import { useTheme } from "../../../theme/ThemeContext";
import { actions } from "../../../theme/actions";
import { typography } from "../../../theme/typography";
import { arrivalLeadLabel, arrivalLeadOptions } from "../../arrivalLead";
import {
    arrivalLeadRevision, readArrivalLeadPreference, readCategoryArrivalLead, saveArrivalLeadPreference,
    saveCategoryArrivalLead, subscribeArrivalLeadPreference,
} from "../../arrivalLeadPreference";
import { isCategoryAvailableForScheduleCreation } from "../../calendarScope";
import { getWritableScheduleCategories } from "../../categoryPermissions";
import type { ScheduleCategory } from "../../types";
import ArrivalLeadControl from "../ArrivalLeadControl";

type Preferences = { memberId: number; fallback: number; values: Map<string, number | undefined> };

function settingLabel(minutes: number) {
    return minutes === 0 ? "정시" : arrivalLeadLabel(minutes);
}

export function useCategoryArrivalSettings(categories: ScheduleCategory[]) {
    const [preferences, setPreferences] = useState<Preferences>();
    const [expandedId, setExpandedId] = useState<string>();
    const [loadFailed, setLoadFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const [saving, setSaving] = useState(false);
    const trigger = useRef<View>(null);
    const revision = useSyncExternalStore(subscribeArrivalLeadPreference, arrivalLeadRevision);
    const savingDefault = useRef(false);
    const [defaultSaveFailed, setDefaultSaveFailed] = useState(false);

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
        load().catch(() => { if (active) setLoadFailed(true); });
        return () => { active = false; };
    }, [categories, retry, revision]);

    async function saveDefault(minutes: (typeof arrivalLeadOptions)[number]) {
        if (!preferences || saving || savingDefault.current) return;
        setDefaultSaveFailed(false);
        if (preferences.fallback === minutes) return;
        savingDefault.current = true;
        setSaving(true);
        try {
            await saveArrivalLeadPreference(preferences.memberId, minutes);
            setPreferences(current => current && { ...current, fallback: minutes });
        } catch {
            setDefaultSaveFailed(true);
        } finally {
            savingDefault.current = false;
            setSaving(false);
        }
    }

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

    return {
        preferences, expandedId, toggle, save, saving, trigger, loadFailed, retry: () => setRetry(n => n + 1),
        saveDefault, defaultSaveFailed,
    };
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
    const accent = { color: actions[mode].accent };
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
                    accessibilityValue={{ text: settingLabel(preferences.fallback) }}
                    accessibilityState={{ disabled: saving, busy: saving }} disabled={saving}
                    onPress={() => save(null)} style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                    <Text style={[styles.value, secondary]}>앱 기본값 사용 · {settingLabel(preferences.fallback)}</Text>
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
    categoryStatus?: React.ReactNode;
};

function AppArrivalDefault({ settings }: { settings: Settings }) {
    const { colors, mode } = useTheme();
    const { width, fontScale } = useWindowDimensions();
    const vertical = fontScale > 1.35 || width < 350;
    const { preferences, saving, defaultSaveFailed, saveDefault } = settings;
    if (!preferences) return null;
    return (
        <View style={[styles.defaultSection, { borderColor: colors.border }]}>
            <Text accessibilityRole="header" style={[styles.defaultTitle, { color: colors.textPrimary }]}>앱 기본값</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="기본 도착 여유시간"
                style={[styles.options, vertical && styles.vertical]}>
                {arrivalLeadOptions.map(minutes => {
                    const checked = minutes === preferences.fallback;
                    const label = settingLabel(minutes);
                    const ink = checked ? actions[mode].accent : colors.textPrimary;
                    return (
                        <Pressable key={minutes} accessibilityRole="radio" accessibilityLabel={`기본 도착 여유시간 ${label}`}
                            accessibilityState={{ checked, disabled: saving }} disabled={saving}
                            onPress={() => saveDefault(minutes)}
                            style={({ pressed }) => [styles.option, !vertical && styles.horizontalOption, {
                                backgroundColor: checked ? actions[mode].selected : colors.surface2,
                                borderColor: checked ? ink : colors.border, opacity: pressed ? 0.62 : 1,
                            }]}>
                            {checked && <Ionicons accessible={false} name="checkmark-outline" size={17} color={ink} />}
                            <Text style={[styles.optionText, { color: ink }]}>{label}</Text>
                        </Pressable>
                    );
                })}
            </View>
            {defaultSaveFailed ? (
                <Text accessibilityRole="alert" style={[styles.note, { color: colors.textPrimary }]}>
                    기본값을 저장하지 못했어요. 다시 선택해 주세요.
                </Text>
            ) : (
                <Text style={[styles.note, { color: colors.textSecondary }]}>새 일정에 적용돼요. 카테고리나 일정별로 바꿀 수 있어요.</Text>
            )}
        </View>
    );
}

export default function CategoryArrivalSettings({ calendars, categories, scope, categoryStatus }: Props) {
    const { colors, mode } = useTheme();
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
            {settings.loadFailed ? (
                <View>
                    <Text accessibilityRole="alert" style={[styles.hint, secondary]}>도착 여유시간을 불러오지 못했어요.</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel="도착 여유시간 다시 불러오기"
                        onPress={settings.retry} style={styles.action}>
                        <Text style={[styles.actionLabel, { color: actions[mode].accent }]}>다시 시도</Text>
                    </Pressable>
                </View>
            ) : !preferences ? (
                <Text style={[styles.hint, secondary]}>설정을 불러오는 중이에요.</Text>
            ) : scope === undefined ? (
                <AppArrivalDefault settings={settings} />
            ) : (
                <Text style={[styles.hint, secondary]}>새 일정에 적용돼요. 일정마다 바꿀 수 있어요.</Text>
            )}
            {categoryStatus ?? (rows.length === 0 ? (
                <Text style={[styles.hint, secondary]}>일정을 추가할 수 있는 카테고리가 없어요.</Text>
            ) : !settings.loadFailed && preferences && groups.map(group => (
                <View key={group.id ?? "personal"}>
                    <Text accessibilityRole="header" style={[styles.group, secondary]}>{group.title}</Text>
                    {group.rows.map(({ id, title, color }) => {
                        const custom = preferences?.values.get(id);
                        const expanded = expandedId === id;
                        const label = (custom === undefined ? "앱 기본값 · " : "") + settingLabel(custom ?? preferences.fallback);
                        const visibleLabel = custom === undefined && scope === undefined ? "기본값" : label;
                        return (
                            <View key={id} style={[styles.item, { borderColor: colors.border }]}>
                                <Pressable ref={expanded ? settings.trigger : undefined} accessibilityRole="button"
                                    accessibilityLabel={`${title} 도착 여유시간`} accessibilityValue={{ text: label }}
                                    accessibilityState={{ expanded, disabled: saving }} disabled={saving} onPress={() => settings.toggle(id)}
                                    style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
                                    <View style={[styles.dot, { backgroundColor: color }]} />
                                    <View style={[styles.copy, stacked && styles.stacked]}>
                                        <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
                                        {!expanded && <Text style={[styles.value, custom === undefined ? secondary : { color: actions[mode].accent }]}>{visibleLabel}</Text>}
                                    </View>
                                    <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={17} color={colors.textSecondary} />
                                </Pressable>
                                {expanded && <CategoryArrivalEditor settings={settings} />}
                            </View>
                        );
                    })}
                </View>
            )))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    list: { paddingBottom: 8 },
    defaultSection: { gap: 10, paddingTop: 4, paddingBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth },
    defaultTitle: typography.value,
    options: { flexDirection: "row", gap: 6 },
    vertical: { flexDirection: "column" },
    horizontalOption: { flex: 1 },
    option: {
        minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
        paddingHorizontal: 4, paddingVertical: 8, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth,
    },
    optionText: { ...typography.control, flexShrink: 1 },
    note: typography.caption,
    hint: { ...typography.label, paddingVertical: 8 },
    group: { ...typography.control, marginTop: 16, marginBottom: 2 },
    item: { borderBottomWidth: StyleSheet.hairlineWidth },
    row: { flexDirection: "row", alignItems: "center", minHeight: 60, gap: 10, paddingVertical: 12 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    copy: { flex: 1, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "space-between" },
    title: { flexShrink: 1, ...typography.value },
    value: { ...typography.body, flexShrink: 1 },
    actions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
    action: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
    save: { marginLeft: "auto" },
    actionLabel: { fontSize: 16, fontWeight: "600" },
    stacked: { flexDirection: "column", alignItems: "flex-start", gap: 4 },
});
