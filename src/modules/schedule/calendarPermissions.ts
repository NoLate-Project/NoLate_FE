import type { ScheduleCalendar } from "../../api/scheduleCalendars";

/** 일정 생성·수정은 캘린더의 소유자, 공동 소유자와 편집자만 수행할 수 있다. */
export function canWriteScheduleCalendar(calendar?: ScheduleCalendar | null): boolean {
    return calendar?.status === "ACTIVE"
        && (calendar.myRole === "OWNER" || calendar.myRole === "CO_OWNER" || calendar.myRole === "EDITOR");
}
export function getWritableScheduleCalendars(
    calendars: ScheduleCalendar[],
): ScheduleCalendar[] {
    return calendars.filter(canWriteScheduleCalendar);
}

/** 카테고리를 추가할 수 있는 활성 캘린더 중 현재 소속 캘린더를 제외합니다. */
export function getCategoryMoveDestinationCalendars(
    calendars: ScheduleCalendar[],
    sourceCalendarId?: number | null,
): ScheduleCalendar[] {
    return calendars.filter((calendar) => (
        canWriteScheduleCalendar(calendar)
        && calendar.id !== sourceCalendarId
    ));
}
