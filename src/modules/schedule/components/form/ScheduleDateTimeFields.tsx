import React from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { formatScheduleFormDate } from "../../scheduleFormDate";
import ScheduleStartArrival, { arrivalCaption } from "./ScheduleStartArrival";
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
    routeReady: boolean;
    arrivalLead: number;
    onArrivalLeadChange: (minutes: number) => void;
    disabled: boolean;
};

/** 등록과 수정 모두 일정의 실제 날짜와 시각만 편집한다. 이동 계획은 아래에서 따로 보여 준다. */
export default function ScheduleDateTimeFields({
    variant, largeText, appointment, endDay, endTime, allDay, hasEndTime, picker, togglePicker,
    handleAllDayChange, handleEndTimeEnabledChange, routeReady, arrivalLead, onArrivalLeadChange, disabled,
}: Props) {
    const { colors, mode } = useTheme();
    const edit = variant === "edit";
    const muted = mode === "dark" ? "#AEAEB2" : colors.textSecondary;
    const toggleProps = {
        hitSlop: { top: 8, right: 6, bottom: 8, left: 6 },
        trackColor: { false: mode === "dark" ? "#3A3A3C" : "#D1D1D6", true: FORM_ACCENT },
        thumbColor: "#FFFFFF",
        style: styles.toggle,
    };
    function field(key: PickerType, label: string, value: string, clock: boolean) {
        const active = picker === key;
        const sameDay = key === "endDate" && !allDay && appointment.toDateString() === endDay.toDateString();
        const caption = key === "startTime" ? arrivalCaption(appointment, arrivalLead) : undefined;
        return (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${label} ${value}`}
                accessibilityValue={caption ? { text: caption } : undefined}
                accessibilityHint={key === "startTime" && routeReady ? "시작 시간과 일찍 도착할 시간을 조절해요" : undefined}
                accessibilityState={{ expanded: active }}
                onPress={() => togglePicker(key)}
                style={({ pressed }) => [
                    styles.field, !largeText && (clock ? styles.clock : styles.date),
                    { backgroundColor: active
                        ? (mode === "dark" ? "rgba(36,107,254,0.16)" : "rgba(36,107,254,0.08)")
                        : pressed ? (mode === "dark" ? "rgba(255,255,255,0.06)" : "rgba(60,60,67,0.05)") : colors.surface2 },
                ]}
            >
                <Text style={[styles.value, clock && styles.clockValue,
                    { color: active ? (mode === "dark" ? "#9FC8FF" : "#185ACC") : sameDay ? muted : colors.textPrimary }]}>
                    {sameDay ? "같은 날" : value}
                </Text>
            </Pressable>
        );
    }
    function row(start: boolean) {
        const title = start ? "시작" : allDay ? "마지막 날" : "종료";
        return (
            <View testID={`schedule-${variant}-${start ? "start" : "end"}-row`} style={[styles.row, largeText && styles.stack]}>
                <Text style={[styles.rowLabel, allDay && styles.dayLabel, { color: colors.textPrimary }]}>{title}</Text>
                {field(start ? "startDate" : "endDate", !start && allDay ? title : `${title} 날짜`,
                    formatScheduleFormDate(start ? appointment : endDay), false)}
                {!allDay && field(start ? "startTime" : "endTime", `${title} 시간`, hhmmText(start ? appointment : endTime), true)}
            </View>
        );
    }
    return (
        <View testID={edit ? "schedule-edit-datetime-card" : "schedule-add-time-card"}
            style={[styles.section, { backgroundColor: colors.surface }]}>
            <View style={[styles.options, largeText && styles.stack]}>
                <Text accessibilityRole="header" style={[styles.heading, { color: colors.textPrimary }]}>일시</Text>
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
            {row(true)}
            {(allDay || hasEndTime) && row(false)}
            {routeReady && !allDay && (
                <ScheduleStartArrival picker={picker} appointment={appointment} minutes={arrivalLead}
                    disabled={disabled} onChange={onArrivalLeadChange} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    section: { marginBottom: 16, borderRadius: 14 },
    options: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 16, minHeight: 48 },
    option: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, justifyContent: "space-between" },
    heading: { marginRight: "auto", fontSize: 16, fontWeight: "700" },
    optionText: { fontSize: 14, fontWeight: "500", flexShrink: 1 },
    toggle: { alignSelf: "center", transform: [{ scale: 0.88 }] },
    row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52, paddingVertical: 4 },
    stack: { flexDirection: "column", alignItems: "stretch", flexWrap: "nowrap" },
    rowLabel: { minWidth: 40, fontSize: 15, fontWeight: "500" },
    dayLabel: { minWidth: 56 },
    field: { minHeight: 44, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10, justifyContent: "center", alignItems: "center" },
    date: { flex: 1.12, minWidth: 0 },
    clock: { flex: 1, minWidth: 0 },
    value: { fontSize: 15, fontVariant: ["tabular-nums"], fontWeight: "500" },
    clockValue: { fontSize: 17, fontWeight: "700" },
});
