import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Keyboard, Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { formatScheduleFormDate, scheduleSummaryDay, scheduleSummaryHours } from "../../scheduleFormDate";
import ScheduleTravelTimes, { type ScheduleTravelTimeProps } from "./ScheduleTravelTimes";
import { arrivalCaption } from "./useDraftArrivalLead";
import { FORM_ACCENT, hhmmText, type PickerType } from "./scheduleAddModalModel";

type Props = {
    variant: "add" | "edit";
    largeText: boolean;
    appointment: Date;
    endDay: Date;
    endTime: Date;
    allDay: boolean;
    hasEndTime: boolean;
    picker: PickerType | null;
    togglePicker: (field: PickerType) => void;
    handleAllDayChange: (value: boolean) => void;
    handleEndTimeEnabledChange: (value: boolean) => void;
    travel?: ScheduleTravelTimeProps;
    arrivalLead: number;
};

/** 이동 일정은 출발과 시작을 연결하고, 각 시각에서 해당 설정만 연다. */
export default function ScheduleDateTimeFields({
    variant, largeText, appointment, endDay, endTime, allDay, hasEndTime, picker, togglePicker,
    handleAllDayChange, handleEndTimeEnabledChange, travel, arrivalLead,
}: Props) {
    const { colors, mode } = useTheme();
    const [optionsOpen, setOptionsOpen] = useState(false);
    const multipleDays = (allDay || hasEndTime) && appointment.toDateString() !== endDay.toDateString();
    const expanded = optionsOpen || Boolean(picker) || multipleDays;
    const edit = variant === "edit";
    const muted = mode === "dark" ? "#AEAEB2" : colors.textSecondary;
    const toggleProps = {
        hitSlop: { top: 8, right: 6, bottom: 8, left: 6 },
        trackColor: { false: mode === "dark" ? "#3A3A3C" : "#D1D1D6", true: FORM_ACCENT },
        thumbColor: "#FFFFFF",
        style: styles.toggle,
    };
    function field(key: PickerType, label: string, value: string, clock: boolean, summary?: string, showStart = false) {
        const active = picker === key;
        const sameDay = key === "endDate" && !allDay && appointment.toDateString() === endDay.toDateString();
        const caption = key === "startTime" ? arrivalCaption(appointment, arrivalLead) : undefined;
        return (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${label} ${value}`}
                accessibilityValue={caption ? { text: caption } : undefined}
                accessibilityHint={key === "startTime" && travel ? "일정 시작 시간을 변경해요." : undefined}
                accessibilityState={{ expanded: active }}
                onPress={() => {
                    setOptionsOpen(false);
                    togglePicker(key);
                }}
                style={({ pressed }) => [
                    styles.field, summary ? styles.summaryField : !largeText && (clock ? styles.clock : styles.date), showStart && styles.start,
                    { backgroundColor: active
                        ? (mode === "dark" ? "rgba(36,107,254,0.16)" : "rgba(36,107,254,0.08)")
                        : pressed ? (mode === "dark" ? "rgba(255,255,255,0.06)" : "rgba(60,60,67,0.05)") : colors.surface2 },
                ]}
            >
                <Text style={[styles.value, clock && styles.clockValue, showStart && styles.timelineClock,
                    { color: active ? (mode === "dark" ? "#9FC8FF" : "#185ACC") : colors.textPrimary }]}>
                    {summary ?? (sameDay ? "같은 날" : value)}
                </Text>
                {showStart && <Text style={[styles.startLabel, { color: colors.textPrimary }]}>시작</Text>}
            </Pressable>
        );
    }
    function disclosure() {
        return (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="일시 상세 설정"
                accessibilityHint="종일과 종료 시간을 설정해요."
                accessibilityState={{ expanded }}
                onPress={() => {
                    Keyboard.dismiss();
                    if (picker) togglePicker(picker);
                    setOptionsOpen(!expanded);
                }}
                style={({ pressed }) => [styles.disclosure, pressed && styles.pressed]}
            >
                <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"} size={18} color={muted} />
            </Pressable>
        );
    }
    const testID = edit ? "schedule-edit-datetime-card" : "schedule-add-time-card";
    const heading = <Text accessibilityRole="header" style={[styles.heading, { color: colors.textPrimary }]}>일시</Text>;
    const date = field("startDate", "시작 날짜", formatScheduleFormDate(appointment), false, scheduleSummaryDay(appointment));
    const hours = scheduleSummaryHours(appointment, hasEndTime ? endTime : undefined);
    const compact = (
        <View style={[styles.summary, { backgroundColor: colors.surface2 }]}>
            {heading}
            <View style={[styles.values, largeText && styles.stack]}>
                {date}
                {allDay ? <Text style={[styles.clockValue, { color: colors.textPrimary }]}>종일</Text> : (
                    <View style={styles.range}>
                        {field("startTime", "시작 시간", hhmmText(appointment), true, hours.start)}
                        {hours.end && <>
                            <Text accessible={false} style={[styles.value, { color: muted }]}>–</Text>
                            {field("endTime", "종료 시간", hhmmText(endTime), true, hours.end)}
                        </>}
                    </View>
                )}
            </View>
            {disclosure()}
        </View>
    );
    function row(start: boolean) {
        const title = start ? "시작" : allDay ? "마지막 날" : "종료";
        return (
            <View testID={`schedule-${variant}-${start ? "start" : "end"}-row`} style={[styles.row, largeText && styles.stack]}>
                <Text style={[styles.rowLabel, allDay && styles.dayLabel, { color: colors.textPrimary }]}>{title}</Text>
                <View style={largeText ? styles.stack : [styles.pair, { backgroundColor: colors.surface2 }]}>
                    {field(start ? "startDate" : "endDate", !start && allDay ? title : `${title} 날짜`,
                        formatScheduleFormDate(start ? appointment : endDay), false)}
                    {!allDay && !largeText && <View style={[styles.divider, { backgroundColor: colors.inputBorder }]} />}
                    {!allDay && field(start ? "startTime" : "endTime", `${title} 시간`, hhmmText(start ? appointment : endTime), true)}
                </View>
            </View>
        );
    }
    const fields = !expanded ? compact : (
        <>
            <View style={styles.options}>
                {heading}
                <View style={[styles.toggles, largeText && styles.stack]}>
                    <View style={styles.option}>
                        <Text style={[styles.optionText, { color: muted }]}>종일</Text>
                        <Switch {...toggleProps} accessibilityLabel="종일 일정" value={allDay} onValueChange={handleAllDayChange} />
                    </View>
                    {!allDay && (
                        <View testID={`schedule-${variant}-end-toggle-row`} style={styles.option}>
                            <Text style={[styles.optionText, { color: muted }]}>종료 시간</Text>
                            <Switch {...toggleProps} accessibilityLabel={edit ? "종료 시간" : "종료 시각 설정"}
                                value={hasEndTime} onValueChange={handleEndTimeEnabledChange} />
                        </View>
                    )}
                </View>
                {!multipleDays && disclosure()}
            </View>
            {row(true)}
            {(allDay || hasEndTime) && row(false)}
        </>
    );
    const timeline = expanded || allDay ? undefined : {
        date,
        start: field("startTime", "시작 시간", hhmmText(appointment), true, scheduleSummaryHours(appointment).start, true),
        disclosure: disclosure(),
    };
    return (
        <View testID={testID} style={[styles.section, { backgroundColor: expanded ? colors.surface : colors.surface2 }]}>
            {travel && !allDay && (!expanded || (multipleDays && !picker)) ? (
                <ScheduleTravelTimes {...travel} startAt={appointment} arrivalLeadMinutes={arrivalLead}
                    timeline={timeline}>
                    {fields}
                </ScheduleTravelTimes>
            ) : fields}
        </View>
    );
}

const styles = StyleSheet.create({
    section: { marginBottom: 16, borderRadius: 14 },
    start: { flexDirection: "row", gap: 4, paddingHorizontal: 0, flexShrink: 1, alignContent: "center", flexWrap: "wrap" },
    timelineClock: { fontSize: 16 },
    startLabel: { fontSize: 14, fontWeight: "500" },
    summary: { borderRadius: 14, minHeight: 56, paddingLeft: 14, flexDirection: "row", alignItems: "center" },
    values: { flexShrink: 1, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap", columnGap: 8 },
    range: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" },
    summaryField: { minWidth: 44, paddingHorizontal: 4 },
    disclosure: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" },
    pressed: { opacity: 0.55 },
    options: { flexDirection: "row", alignItems: "center", minHeight: 48, gap: 4 },
    toggles: { flexDirection: "row", flexShrink: 1, justifyContent: "flex-end", flexWrap: "wrap", columnGap: 8 },
    option: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, justifyContent: "space-between" },
    heading: { marginRight: "auto", fontSize: 16, fontWeight: "700" },
    optionText: { fontSize: 14, fontWeight: "500", flexShrink: 1 },
    toggle: { alignSelf: "center", transform: [{ scale: 0.88 }] },
    row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingVertical: 4 },
    pair: { flex: 1, flexDirection: "row", alignItems: "center", borderRadius: 10 },
    divider: { width: 1, height: 20 },
    stack: { flexDirection: "column", alignItems: "stretch", flexWrap: "nowrap", gap: 8 },
    rowLabel: { minWidth: 40, fontSize: 15, fontWeight: "500" },
    dayLabel: { minWidth: 56 },
    field: { minHeight: 44, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10, justifyContent: "center", alignItems: "center" },
    date: { flex: 1.12, minWidth: 0 },
    clock: { flex: 1, minWidth: 0 },
    value: { fontSize: 15, fontVariant: ["tabular-nums"], fontWeight: "500" },
    clockValue: { fontSize: 17, fontWeight: "700" },
});
