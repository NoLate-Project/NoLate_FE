import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { getAuthMember } from "../../../auth/authStorage";
import { useTheme } from "../../../theme/ThemeContext";
import { arrivalLeadLabel } from "../../arrivalLead";
import { readArrivalLeadPreference, readCalendarArrivalLead, saveCalendarArrivalLead } from "../../arrivalLeadPreference";
import ArrivalLeadControl from "../ArrivalLeadControl";

type CalendarId = number | null;
type Settings = { memberId: number; fallback: number; values: Map<CalendarId, number | undefined> };

type Props = {
    calendars: ScheduleCalendar[];
    target?: { id: CalendarId; title: string };
    onSaved: () => void;
};

export default function CalendarArrivalSettings({ calendars, target, onSaved }: Props) {
    const { colors, mode } = useTheme();
    const stacked = useWindowDimensions().fontScale > 1.2;
    const [settings, setSettings] = useState<Settings>();
    const [draft, setDraft] = useState<{ id: CalendarId; minutes: number }>();
    const [saving, setSaving] = useState(false);
    const savingRef = useRef(false);
    const [error, setError] = useState<string>();
    const [retry, setRetry] = useState(0);
    const trigger = useRef<View>(null);
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);
    useEffect(() => {
        let active = true;
        async function load() {
            const memberId = (await getAuthMember())?.id;
            if (!memberId) throw new Error("Missing member");
            const keys = target ? [target.id] : [null, ...calendars.map(calendar => calendar.id)];
            const fallback = await readArrivalLeadPreference(memberId);
            const entries = await Promise.all(keys.map(async id => [id, await readCalendarArrivalLead(memberId, id)] as const));
            if (!active) return;
            const values = new Map(entries);
            setSettings({ memberId, fallback, values });
            if (target) setDraft(current => current ?? { id: target.id, minutes: values.get(target.id) ?? fallback });
        }
        setError(undefined);
        load().catch(() => { if (active) setError("도착 여유시간을 불러오지 못했어요."); });
        return () => { active = false; };
    }, [calendars, retry, target]);

    async function save(minutes: number | null) {
        if (!draft || !settings || savingRef.current) return;
        savingRef.current = true;
        const button = trigger.current;
        setSaving(true);
        setError(undefined);
        try {
            await saveCalendarArrivalLead(settings.memberId, draft.id, minutes);
            if (!mounted.current) return;
            if (target) {
                onSaved();
                return;
            }
            setSettings({ ...settings, values: new Map(settings.values).set(draft.id, minutes ?? undefined) });
            setDraft(undefined);
            requestAnimationFrame(() => { if (button) AccessibilityInfo.sendAccessibilityEvent?.(button, "focus"); });
        } catch {
            setError("저장하지 못했어요. 다시 시도해 주세요.");
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    }

    const secondary = { color: colors.textSecondary };
    const primary = { color: colors.textPrimary };
    const accent = { color: mode === "dark" ? "#ADCFFF" : "#174DAB" };
    if (!settings) return (
        <View>
            <Text style={[styles.hint, secondary]}>{error ?? "설정을 불러오는 중이에요."}</Text>
            {error && <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.actionLabel, accent]}>다시 시도</Text>
            </Pressable>}
        </View>
    );
    const rows = target ? [{ ...target, color: undefined }] : [{ id: null, title: "개인 일정", color: undefined }, ...calendars];
    return (
        <ScrollView contentContainerStyle={styles.list}>
            {target && <Text style={[styles.title, primary]}>도착 여유시간</Text>}
            <Text style={[styles.hint, secondary]}>새 일정에만 적용돼요. 일정마다 바꿀 수 있어요.</Text>
            {rows.map(({ id, title, color }) => {
                const custom = settings.values.get(id);
                const minutes = custom ?? settings.fallback;
                const expanded = draft?.id === id;
                const label = expanded ? arrivalLeadLabel(draft.minutes)
                    : (custom === undefined ? "앱 기본값 · " : "") + arrivalLeadLabel(minutes);
                return (
                    <View key={id ?? "personal"} style={[!target && styles.item, { borderColor: colors.border }]}>
                        {!target && <Pressable ref={expanded ? trigger : undefined} accessibilityRole="button" accessibilityLabel={`${title} 도착 여유시간`}
                            accessibilityValue={{ text: label }} accessibilityState={{ expanded, disabled: saving }}
                            disabled={saving} onPress={() => { setError(undefined); setDraft(expanded ? undefined : { id, minutes }); }}
                            style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
                            {color && <View style={[styles.dot, { backgroundColor: color }]} />}
                            <View style={[styles.copy, stacked && styles.stacked]}>
                                <Text style={[styles.title, primary]}>{title}</Text>
                                <Text style={[styles.value, secondary]}>{label}</Text>
                            </View>
                            <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={18} color={colors.textSecondary} />
                        </Pressable>}
                        {expanded && <>
                            <ArrivalLeadControl minutes={draft.minutes} disabled={saving} onChange={value => setDraft({ id, minutes: value })} />
                            {error && <Text accessibilityRole="alert" style={[styles.hint, primary]}>{error}</Text>}
                            <View style={[styles.actions, stacked && styles.stacked]}>
                                {custom !== undefined && <Pressable accessibilityRole="button" accessibilityLabel="앱 기본값 사용" accessibilityValue={{ text: arrivalLeadLabel(settings.fallback) }}
                                    accessibilityState={{ disabled: saving, busy: saving }} disabled={saving}
                                    onPress={() => save(null)} style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                                    <Text style={[styles.value, secondary]}>앱 기본값 사용 · {arrivalLeadLabel(settings.fallback)}</Text>
                                </Pressable>}
                                <Pressable accessibilityRole="button" accessibilityLabel="도착 여유시간 저장"
                                    accessibilityState={{ disabled: saving, busy: saving }} disabled={saving}
                                    onPress={() => save(draft.minutes)} style={({ pressed }) => [styles.action, styles.save, { opacity: pressed ? 0.6 : 1 }]}>
                                    <Text style={[styles.actionLabel, accent]}>{saving ? "저장 중" : "저장"}</Text>
                                </Pressable>
                            </View>
                        </>}
                    </View>
                );
            })}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    list: { paddingBottom: 8 },
    hint: { fontSize: 14, lineHeight: 21, paddingVertical: 8 },
    item: { borderBottomWidth: StyleSheet.hairlineWidth },
    row: { flexDirection: "row", alignItems: "center", minHeight: 60, gap: 8, paddingVertical: 12 },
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
