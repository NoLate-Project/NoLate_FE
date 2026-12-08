import React from "react";
import { mergeDateTime, type PickerType } from "./scheduleAddModalModel";
import ScheduleTimeEditor, { type EditorTravel } from "./ScheduleTimeEditor";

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
    travel?: EditorTravel;
    arrivalLead: number;
    categoryId?: string;
};

/** 등록·수정에서는 기존 폼의 날짜 선택기와 범위 보정 로직을 그대로 사용한다. */
export default function ScheduleDateTimeFields({
    variant, appointment, endDay, endTime, allDay, hasEndTime, picker, togglePicker,
    handleAllDayChange, handleEndTimeEnabledChange, travel, arrivalLead, categoryId,
}: Props) {
    const endAt = allDay ? endDay : hasEndTime ? mergeDateTime(endDay, endTime) : undefined;
    return (
        <ScheduleTimeEditor
            testID={variant === "edit" ? "schedule-edit-datetime-card" : "schedule-add-time-card"}
            appointment={appointment}
            endAt={endAt}
            arrivalLead={arrivalLead}
            categoryId={categoryId}
            travel={allDay ? undefined : travel}
            picker={picker}
            onPick={togglePicker}
            options={{ variant, allDay, hasEndTime, handleAllDayChange, handleEndTimeEnabledChange }}
        />
    );
}
