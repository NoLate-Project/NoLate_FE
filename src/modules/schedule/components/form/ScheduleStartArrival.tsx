import React, { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../../theme/ThemeContext";
import { savedArrivalLead } from "../../arrivalLead";
import { newRouteArrivalLead } from "../../arrivalLeadPreference";
import { formatRouteClock } from "../../routeInfo";
import ArrivalLeadControl from "../ArrivalLeadControl";

/** Resolve an unsaved calendar default without freezing it into the draft. */
export function useDraftArrivalLead(ready: boolean, route: unknown, calendarId: number | null = null) {
    const saved = savedArrivalLead(route);
    const [preference, setPreference] = useState<{ calendarId: number | null; minutes: number }>();
    useEffect(() => {
        if (!ready || saved !== undefined) return;
        let active = true;
        newRouteArrivalLead(undefined, calendarId).then(minutes => {
            if (active) setPreference({ calendarId, minutes });
        });
        return () => { active = false; };
    }, [calendarId, ready, saved]);
    return ready ? saved ?? (preference?.calendarId === calendarId ? preference.minutes : 0) : 0;
}

export function arrivalCaption(appointment: Date, minutes: number) {
    if (!minutes) return undefined;
    const arrival = new Date(appointment.getTime() - minutes * 60_000);
    const day = arrival.toDateString() === appointment.toDateString() ? "" : "전날 ";
    return `${day}${formatRouteClock(arrival)} 도착 목표`;
}

type Props = {
    appointment: Date;
    minutes: number;
    disabled?: boolean;
    picker?: string | null;
    onChange: (minutes: number) => void;
};

export default function ScheduleStartArrival({ appointment, minutes, disabled, picker, onChange }: Props) {
    const { colors } = useTheme();
    // Android's native time dialog covers the form until the picker closes.
    const [androidOpen, setAndroidOpen] = useState(false);
    useEffect(() => {
        if (Platform.OS === "android" && picker) setAndroidOpen(picker === "startTime");
    }, [picker]);
    if (picker !== undefined && picker !== "startTime" && !androidOpen) return null;
    const caption = arrivalCaption(appointment, minutes);
    return (
        <View style={styles.editor}>
            <View style={styles.heading}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>일찍 도착</Text>
                {caption && <Text accessibilityLiveRegion="polite" style={[styles.label, { color: colors.textSecondary }]}>
                    {caption}
                </Text>}
                {androidOpen && (
                    <Pressable accessibilityRole="button" accessibilityLabel="일찍 도착 설정 완료"
                        style={styles.done} onPress={() => setAndroidOpen(false)}>
                        <Text style={[styles.label, { color: colors.textPrimary }]}>완료</Text>
                    </Pressable>
                )}
            </View>
            <ArrivalLeadControl minutes={minutes} onChange={onChange} disabled={disabled} />
        </View>
    );
}

const styles = StyleSheet.create({
    editor: { gap: 8, paddingHorizontal: 10, paddingVertical: 12 },
    done: { minHeight: 48, minWidth: 48, alignItems: "center", justifyContent: "center" },
    heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
    label: { fontSize: 15, fontWeight: "500", fontVariant: ["tabular-nums"] },
});
