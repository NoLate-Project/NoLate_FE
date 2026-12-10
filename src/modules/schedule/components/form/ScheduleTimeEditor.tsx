import { typography } from "../../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { useTheme } from "../../../theme/ThemeContext";
import { formatRouteClock, formatRouteDuration } from "../../routeInfo";
import { formatScheduleFormDate, scheduleSummaryDay, scheduleSummaryHours } from "../../scheduleFormDate";
import { formatDateRange, formatTimeRange } from "../../plainScheduleDetailPresentation";
import ArrivalLeadControl from "../ArrivalLeadControl";
import { getNotificationRouteTiming } from "./notificationSettingsPalette";
import { FORM_ACCENT, hhmmText, type PickerType } from "./scheduleAddModalModel";
import { useScheduleFormGroup } from "./ScheduleFormGroup";
import type { ScheduleTravelTimeProps } from "./ScheduleTravelTimes";
import { arrivalCaption, useArrivalLeadDefault } from "./useDraftArrivalLead";

export type EditorTravel = Pick<ScheduleTravelTimeProps,
    "savedAlarmEstimate" | "routeInfo" | "routePlannedArrivalAt" | "travelMinutes" | "arrivalDisabled" | "onArrivalLeadChange"
> & {
    arrivalLeadOverridden?: boolean;
    onArrivalLeadReset?: () => void;
};

type RangeOptions = {
    variant: "add" | "edit";
    allDay: boolean;
    hasEndTime: boolean;
    handleAllDayChange: (value: boolean) => void;
    handleEndTimeEnabledChange: (value: boolean) => void;
};

type Props = {
    appointment: Date;
    endAt?: Date;
    categoryId?: string | null;
    arrivalLead: number;
    travel?: EditorTravel;
    onPick: (key: PickerType) => void;
    picker?: PickerType | null;
    options?: RangeOptions;
    expandedInitially?: boolean;
    disabled?: boolean;
    testID?: string;
    dateBadge?: React.ReactNode;
    timeBadge?: React.ReactNode;
    dateRef?: React.Ref<View>;
    timeRef?: React.Ref<View>;
    dateAccessibilityLabel?: string;
    timeAccessibilityLabel?: string;
    dateAccessibilityValue?: string;
    timeAccessibilityValue?: string;
    /** Quick-input picker seed must stay hidden when the source contains no clock. */
    timeMissing?: boolean;
};

export function departureText(appointment: Date, lead: number, travel?: EditorTravel) {
    if (!travel) return;
    const { savedAlarmEstimate, routeInfo, routePlannedArrivalAt, travelMinutes } = travel;
    const target = new Date(appointment.getTime() - lead * 60_000);
    const { recommendedDepartureAt } = getNotificationRouteTiming(
        routeInfo, savedAlarmEstimate ? appointment : target, routePlannedArrivalAt, savedAlarmEstimate,
    );
    // A changed or expired saved estimate must never be replaced by the old trip's duration.
    const departure = recommendedDepartureAt ?? (!savedAlarmEstimate && !routeInfo && travelMinutes &&
        Number.isFinite(travelMinutes) && travelMinutes > 0 ? new Date(target.getTime() - travelMinutes * 60_000) : undefined);
    if (!departure || !Number.isFinite(departure.getTime())) return;
    const day = departure.toDateString() === appointment.toDateString() ? "" : departure < appointment ? "전날 " : "다음 날 ";
    return day + formatRouteClock(departure);
}

/** 접힌 요약은 버튼 하나다. 실제 시작과 계산한 출발 시각은 펼친 뒤에도 구분한다. */
export default function ScheduleTimeEditor({
    appointment, endAt, travel, arrivalLead, categoryId, picker, onPick, options,
    expandedInitially, disabled = false, testID, dateBadge, timeBadge, dateRef, timeRef,
    dateAccessibilityLabel, timeAccessibilityLabel, dateAccessibilityValue, timeAccessibilityValue,
    timeMissing = false,
}: Props) {
    const { colors, mode } = useTheme();
    const { muted, accent, divider } = useScheduleFormGroup();
    const allDay = !!options?.allDay;
    const multipleDays = !!endAt && appointment.toDateString() !== endAt.toDateString();
    const [open, setOpen] = useState(!!expandedInitially || multipleDays);
    const [details, setDetails] = useState(false);
    const [editingLead, setEditingLead] = useState(false);
    const expanded = open || !!picker;
    const showOptions = details || multipleDays || allDay;
    const canEditLead = !!travel?.onArrivalLeadChange && !allDay;
    const leadOpen = editingLead && canEditLead && !picker;
    const preference = useArrivalLeadDefault(canEditLead && expanded, categoryId);
    const isDefault = !travel?.arrivalLeadOverridden && preference?.minutes === arrivalLead;
    const source = !isDefault ? (preference || travel?.arrivalLeadOverridden ? "이 일정만" : "")
        : preference.source === "category" ? "카테고리 기본" : "앱 기본";
    const leadLabel = arrivalLead ? formatRouteDuration(arrivalLead) : "없음";
    const editing = options?.variant === "edit";
    // On the edit screen the route card owns the departure estimate, even while the time picker is open.
    const departure = !editing && !allDay && !timeMissing ? departureText(appointment, arrivalLead, travel) : undefined;
    const date = scheduleSummaryDay(appointment);
    const dateRange = editing ? formatDateRange(appointment, endAt, "long") : multipleDays ? date + " – " + scheduleSummaryDay(endAt) : date;
    const hours = scheduleSummaryHours(appointment, endAt);
    const summary = timeMissing ? "시간 선택" : allDay ? "종일" : editing ? formatTimeRange(appointment, endAt) : departure
        ? departure + " 출발, " + hhmmText(appointment) + " 시작"
        : [hours.start, hours.end].filter(Boolean).join(" – ");
    const ink = { color: colors.textPrimary };
    const secondary = { color: muted };
    const blue = { color: accent };
    const lockLead = disabled || !!travel?.arrivalDisabled;
    const variant = options?.variant;

    // Imported ranges can arrive after the sheet has mounted. A manual collapse stays closed.
    useEffect(() => {
        if (multipleDays || expandedInitially) setOpen(true);
    }, [multipleDays, expandedInitially]);
    useEffect(() => {
        if (!canEditLead || picker) setEditingLead(false);
    }, [canEditLead, picker]);

    function closePicker() {
        if (picker) onPick(picker);
    }
    function pick(key: PickerType) {
        Keyboard.dismiss();
        setEditingLead(false);
        onPick(key);
    }
    function toggleOpen() {
        Keyboard.dismiss();
        closePicker();
        setEditingLead(false);
        setDetails(false);
        setOpen(!expanded);
    }
    function timeRow(start: boolean, value: Date) {
        const key = start ? "startTime" : "endTime";
        const title = start ? "시작" : "종료";
        const selected = picker === key;
        const displayTime = timeMissing ? "시간 선택" : hhmmText(value);
        const label = (start && timeAccessibilityLabel) || title + " 시간 " + displayTime;
        const caption = start ? timeAccessibilityValue ?? (timeMissing ? "시간 미확정" : arrivalCaption(appointment, arrivalLead)) : undefined;
        return (
            <Pressable
                ref={start ? timeRef : undefined}
                testID={variant && `schedule-${variant}-${start ? "start" : "end"}-row`}
                accessibilityRole="button" accessibilityLabel={label}
                accessibilityValue={caption ? { text: caption } : undefined}
                accessibilityState={{ expanded: selected, disabled }}
                disabled={disabled} onPress={() => pick(key)}
                style={({ pressed }) => [s.row, pressed && s.pressed]}
            >
                <Text style={[s.label, secondary]}>{title}</Text>
                <View style={s.values}>
                    {start && timeBadge}
                    <Text style={[s.clock, selected ? blue : ink]}>{displayTime}</Text>
                </View>
            </Pressable>
        );
    }
    const switchProps = {
        trackColor: { false: mode === "dark" ? "#3A3A3C" : "#D1D1D6", true: FORM_ACCENT },
        thumbColor: "#FFFFFF",
        hitSlop: { top: 8, right: 6, bottom: 8, left: 6 },
        style: s.toggle,
        disabled,
    };
    if (!expanded) return (
        <Pressable
            testID={testID}
            accessibilityRole="button" accessibilityLabel="일정 시간 편집"
            accessibilityState={{ expanded: false, disabled }}
            accessibilityValue={{ text: dateRange + ", " + summary }}
            onPress={toggleOpen} disabled={disabled}
            style={({ pressed }) => [s.summary, editing && s.editSummary, pressed && s.pressed]}
        >
            <View style={s.between}>
                <Text lineBreakStrategyIOS="hangul-word" style={editing
                    ? [s.editDate, { color: mode === "dark" ? muted : "#565D69" }]
                    : [s.date, ink]}>{dateRange}</Text>
                {dateBadge}
                <Ionicons name="chevron-down-outline" size={19} color={muted} accessible={false} />
            </View>
            <View style={s.times}>
                {departure ? <>
                    <Text style={[s.clock, blue]}>{departure}<Text style={s.role}> 출발</Text></Text>
                    <Ionicons name="arrow-forward-outline" size={16} color={muted} accessible={false} />
                    <Text style={[s.clock, ink]}>{hhmmText(appointment)}<Text style={s.role}> 시작</Text></Text>
                </> : <Text style={[editing ? s.editRange : s.clock, ink]}>{summary}</Text>}
                {timeBadge}
            </View>
        </Pressable>
    );

    return (
        <View testID={testID} style={s.open}>
            <View style={s.between}>
                <Pressable
                    ref={dateRef} accessibilityRole="button"
                    accessibilityLabel={dateAccessibilityLabel ?? "시작 날짜 " + formatScheduleFormDate(appointment)}
                    accessibilityValue={dateAccessibilityValue ? { text: dateAccessibilityValue } : undefined}
                    accessibilityState={{ expanded: picker === "startDate", disabled }}
                    disabled={disabled} onPress={() => pick("startDate")}
                    style={({ pressed }) => [s.dateButton, pressed && s.pressed]}
                >
                    <Text style={[s.date, picker === "startDate" ? blue : ink]}>{date}</Text>
                    <Ionicons name="calendar-outline" size={15} color={muted} accessible={false} />
                    {dateBadge}
                </Pressable>
                {options && !multipleDays && !allDay && (
                    <Pressable
                        accessibilityRole="button" accessibilityLabel="일시 상세 설정"
                        accessibilityHint="종일과 종료 날짜, 종료 시간 사용 여부를 설정해요."
                        accessibilityState={{ expanded: details }}
                        onPress={() => { closePicker(); setEditingLead(false); setDetails(!details); }}
                        style={({ pressed }) => [s.icon, pressed && s.pressed]}
                    >
                        <Ionicons name="ellipsis-horizontal-outline" size={19} color={details ? accent : muted} accessible={false} />
                    </Pressable>
                )}
                <Pressable accessibilityRole="button" accessibilityLabel="일정 시간 접기" accessibilityState={{ expanded: true }}
                    onPress={toggleOpen} style={({ pressed }) => [s.icon, s.right, pressed && s.pressed]}>
                    <Ionicons name="chevron-up-outline" size={19} color={muted} accessible={false} />
                </Pressable>
            </View>
            {options && showOptions && (
                <View style={s.switches}>
                    <View style={s.switch}>
                        <Text style={[s.label, secondary]}>종일</Text>
                        <Switch {...switchProps} accessibilityLabel="종일 일정" value={allDay}
                            onValueChange={value => { setEditingLead(false); options.handleAllDayChange(value); }} />
                    </View>
                    {!allDay && (
                        <View testID={`schedule-${variant}-end-toggle-row`} style={s.switch}>
                            <Text style={[s.label, secondary]}>종료 시간</Text>
                            <Switch {...switchProps} accessibilityLabel={variant === "edit" ? "종료 시간" : "종료 시각 설정"}
                                value={options.hasEndTime} onValueChange={options.handleEndTimeEnabledChange} />
                        </View>
                    )}
                </View>
            )}
            {!allDay && timeRow(true, appointment)}
            {endAt && showOptions && (
                <Pressable accessibilityRole="button"
                    accessibilityLabel={(allDay ? "마지막 날 " : "종료 날짜 ") + formatScheduleFormDate(endAt)}
                    accessibilityState={{ expanded: picker === "endDate", disabled }} disabled={disabled}
                    onPress={() => pick("endDate")} style={({ pressed }) => [s.row, pressed && s.pressed]}>
                    <Text style={[s.label, secondary]}>{allDay ? "마지막 날" : "종료 날짜"}</Text>
                    <Text style={[s.value, picker === "endDate" ? blue : ink]}>{scheduleSummaryDay(endAt)}</Text>
                </Pressable>
            )}
            {!allDay && endAt && timeRow(false, endAt)}
            {canEditLead && (
                <Pressable accessibilityLabel="도착 여유" accessibilityRole="button"
                    accessibilityValue={{ text: [isDefault ? source + "값" : source, leadLabel].filter(Boolean).join(" ") }}
                    accessibilityState={{ expanded: leadOpen, disabled: lockLead }} disabled={lockLead}
                    onPress={() => { Keyboard.dismiss(); closePicker(); setEditingLead(!leadOpen); }}
                    style={({ pressed }) => [s.row, pressed && s.pressed]}>
                    <Text style={[s.label, secondary]}>도착 여유</Text>
                    <View style={s.values}>
                        {!!source && <Text style={[s.source, secondary]}>{source}</Text>}
                        {!leadOpen && <Text style={[s.value, ink]}>{leadLabel}</Text>}
                        <Ionicons name={leadOpen ? "chevron-up-outline" : "chevron-down-outline"} size={16} color={muted} accessible={false} />
                    </View>
                </Pressable>
            )}
            {leadOpen && travel?.onArrivalLeadChange && <>
                <ArrivalLeadControl variant="inline" minutes={arrivalLead} disabled={lockLead} onChange={travel.onArrivalLeadChange} />
                {preference && !isDefault && (
                    <Pressable accessibilityRole="button" accessibilityLabel="기본값으로 복원" disabled={lockLead}
                        accessibilityValue={{ text: preference.minutes ? formatRouteDuration(preference.minutes) : "없음" }}
                        onPress={() => {
                            if (travel.onArrivalLeadReset) travel.onArrivalLeadReset();
                            else travel.onArrivalLeadChange?.(preference.minutes);
                            setEditingLead(false);
                        }} style={({ pressed }) => [s.restore, pressed && s.pressed]}>
                        <Ionicons name="refresh-outline" size={15} color={accent} accessible={false} />
                        <Text style={[s.role, blue]}>기본값으로 복원</Text>
                    </Pressable>
                )}
            </>}
            {departure && <>
                <View style={divider} />
                <View style={s.row} accessible accessibilityLabel={"예상 출발 " + departure} accessibilityLiveRegion="polite">
                    <Text style={[s.label, secondary]}>예상 출발</Text>
                    <Text style={[s.clock, blue]}>{departure}</Text>
                </View>
            </>}
        </View>
    );
}

const s = StyleSheet.create({
    summary: { paddingVertical: 16, gap: 10 },
    editSummary: { paddingVertical: 15, gap: 4, borderRadius: 12 },
    editDate: { ...typography.control, flexShrink: 1 },
    editRange: { ...typography.sheetTitle, fontVariant: ["tabular-nums"], letterSpacing: -0.35, flexShrink: 1 },
    between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
    date: { fontSize: 16, fontWeight: "600", flexShrink: 1 },
    times: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" },
    clock: { fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
    role: { fontSize: 14, fontWeight: "500" },
    open: { paddingVertical: 4 },
    dateButton: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", alignContent: "center", gap: 6, flexWrap: "wrap" },
    icon: { minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" },
    right: { marginRight: -12 },
    pressed: { opacity: 0.54 },
    row: { minHeight: 46, alignContent: "center", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
    label: typography.body,
    value: typography.value,
    values: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", flexShrink: 1, justifyContent: "flex-end" },
    source: typography.caption,
    restore: { minHeight: 44, alignItems: "center", justifyContent: "flex-end", gap: 4, flexDirection: "row" },
    toggle: { alignSelf: "center", transform: [{ scale: 0.88 }] },
    switches: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
    switch: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 8 },
});
