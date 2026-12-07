import {
    endAfterStartTimeChange,
    formatScheduleFormDate,
    getDefaultScheduleFormStart,
    getDefaultScheduleStartTime,
    getScheduleAllDayFormEndDay,
    getScheduleCalendarDateKey,
    getScheduleFormEndWhenMovingStartDate,
    normalizeScheduleFormRange,
    scheduleSummaryDay,
    scheduleSummaryHours,
    startOfLocalScheduleDay,
} from "../src/modules/schedule/scheduleFormDate";

describe("schedule form date presentation", () => {
    it("shows a short local day without hiding a different year", () => {
        const today = new Date(2026, 11, 31, 23, 59);
        expect(scheduleSummaryDay(new Date(2026, 11, 31), today)).toBe("오늘");
        expect(scheduleSummaryDay(new Date(2027, 0, 1), today)).toBe("내일");
        expect(scheduleSummaryDay(new Date(2027, 0, 2), today)).toBe("2027년 1월 2일");
        expect(scheduleSummaryDay(new Date(2026, 11, 7), today)).toBe("12월 7일 (월)");
    });

    it("only omits whole-hour minutes and a repeated meridiem", () => {
        const time = (hour: number, minute = 0) => new Date(2026, 11, 7, hour, minute);
        expect(scheduleSummaryHours(time(21), time(22))).toEqual({ start: "오후 9시", end: "10시" });
        expect(scheduleSummaryHours(time(11, 30), time(12))).toEqual({ start: "오전 11:30", end: "오후 12:00" });
        expect(scheduleSummaryHours(time(0)).start).toBe("오전 12시");
    });

    it("keeps the duration when the edited start moves the end past midnight", () => {
        const start = new Date(2026, 11, 31, 21);
        const end = new Date(2026, 11, 31, 22);
        const range = { startDay: start, startTime: start, endDay: end, endTime: end, allDay: false, hasEndTime: true };
        const selected = new Date(2026, 11, 31, 23, 30);
        expect(endAfterStartTimeChange(range, selected)).toEqual(new Date(2027, 0, 1, 0, 30));
        expect(endAfterStartTimeChange({ ...range, hasEndTime: false }, selected)).toBeUndefined();
    });

    it("computes the default start time from the moment the form opens", () => {
        const openedAt = new Date(2026, 6, 17, 17, 15, 48, 320);
        const start = getDefaultScheduleStartTime(openedAt);

        expect(start.getHours()).toBe(17);
        expect(start.getMinutes()).toBe(45);
        expect(start.getSeconds()).toBe(0);
        expect(start.getMilliseconds()).toBe(0);
        expect(openedAt.getMinutes()).toBe(15);
    });

    it("moves today's default date across midnight together with the 30-minute start time", () => {
        const openedAt = new Date(2026, 6, 17, 23, 45);
        const next = getDefaultScheduleFormStart("2026-07-17", openedAt);

        expect(getScheduleCalendarDateKey(next.startDay)).toBe("2026-07-18");
        expect(next.startTime.getHours()).toBe(0);
        expect(next.startTime.getMinutes()).toBe(15);
    });

    it("preserves an explicitly selected non-today date", () => {
        const openedAt = new Date(2026, 6, 17, 23, 45);
        const next = getDefaultScheduleFormStart("2026-07-20", openedAt);

        expect(getScheduleCalendarDateKey(next.startDay)).toBe("2026-07-20");
        expect(next.startTime.getHours()).toBe(0);
        expect(next.startTime.getMinutes()).toBe(15);
    });

    it("keeps the display label separate from the calendar date key", () => {
        const date = new Date(2026, 6, 17, 7, 30);

        expect(formatScheduleFormDate(date)).toBe("2026. 7. 17.");
        expect(getScheduleCalendarDateKey(date)).toBe("2026-07-17");
    });

    it("preserves the local calendar day when normalizing to midnight", () => {
        const date = new Date(2026, 6, 17, 1, 5);
        const normalized = startOfLocalScheduleDay(date);

        expect(getScheduleCalendarDateKey(normalized)).toBe("2026-07-17");
        expect(normalized.getHours()).toBe(0);
        expect(normalized.getMinutes()).toBe(0);
    });

    it("saves a same-day all-day edit with an exclusive next-midnight end", () => {
        const day = new Date(2026, 6, 17, 13, 20);
        const range = normalizeScheduleFormRange({
            startDay: day,
            startTime: new Date(2026, 6, 17, 9, 30),
            endDay: day,
            endTime: new Date(2026, 6, 17, 9, 30),
            allDay: true,
            hasEndTime: false,
        });

        expect(getScheduleCalendarDateKey(range.startAt)).toBe("2026-07-17");
        expect(getScheduleCalendarDateKey(range.endAt)).toBe("2026-07-18");
        expect(range.startAt.getHours()).toBe(0);
        expect(range.endAt.getHours()).toBe(0);
        expect(range.endAt.getTime()).toBeGreaterThan(range.startAt.getTime());
        expect(range.hasEndTime).toBe(false);
        expect(range.allDay).toBe(true);
    });

    it("round-trips a stored exclusive all-day end through the inclusive form day", () => {
        const startAt = new Date(2026, 6, 17);
        const storedEndAt = new Date(2026, 6, 20);
        const formEndDay = getScheduleAllDayFormEndDay(startAt, storedEndAt);
        const range = normalizeScheduleFormRange({
            startDay: startAt,
            startTime: startAt,
            endDay: formEndDay,
            endTime: formEndDay,
            allDay: true,
            hasEndTime: false,
        });

        expect(getScheduleCalendarDateKey(formEndDay)).toBe("2026-07-19");
        expect(getScheduleCalendarDateKey(range.endAt)).toBe("2026-07-20");
    });

    it("keeps timed payloads explicitly non-all-day", () => {
        const range = normalizeScheduleFormRange({
            startDay: new Date(2026, 6, 17),
            startTime: new Date(2026, 6, 17, 19),
            endDay: new Date(2026, 6, 17),
            endTime: new Date(2026, 6, 17, 20),
            allDay: false,
            hasEndTime: true,
        });

        expect(range.allDay).toBe(false);
        expect(range.hasEndTime).toBe(true);
    });

    it("keeps an overnight duration when the new start day is after the old end day", () => {
        const range = {
            startDay: new Date(2026, 10, 16),
            startTime: new Date(2026, 10, 16, 23, 40),
            endDay: new Date(2026, 10, 17),
            endTime: new Date(2026, 10, 17, 0, 40),
            allDay: false,
            hasEndTime: true,
        };
        expect(getScheduleFormEndWhenMovingStartDate(range, new Date(2026, 10, 30)))
            .toEqual(new Date(2026, 11, 1, 0, 40));
        expect(getScheduleFormEndWhenMovingStartDate(range, new Date(2026, 10, 17)))
            .toBeUndefined();
        expect(getScheduleFormEndWhenMovingStartDate({ ...range, allDay: true }, new Date(2026, 10, 30)))
            .toBeUndefined();
    });
});
