import { arrivalDeadline, routeArrivalLead } from "./arrivalLead";
import { getActiveCalendarScheduleCacheMemberId } from "./calendarScheduleCache";
import { formatDayTimelineDeparture, getCalendarActualDeparture, getDayTimelineEventMetadata } from "./dayTimelineLayout";
import { DEPARTURE_TIME_LABEL, supportsDepartureAlarm, withPersonalDepartureAlarm } from "./departureAlarmInputs";
import type { ScheduleItem } from "./types";

export type ScheduleTravelClock = {
    kind: "actual" | "departure" | "arrival";
    at: string;
    clock: string;
    label: typeof DEPARTURE_TIME_LABEL | "실제 출발" | "도착 목표";
    day: string;
};

function relativeDay(at: string, startAt: string) {
    const date = new Date(at);
    const start = new Date(startAt);
    if (date.toDateString() === start.toDateString()) return "";
    start.setDate(start.getDate() - 1);
    return date.toDateString() === start.toDateString() ? "전날" : `${date.getMonth() + 1}/${date.getDate()}`;
}

/** A saved or refreshed departure already includes the lead. Without an ETA only the arrival target is known. */
export function getScheduleTravelClock(
    schedule: ScheduleItem, departureAt?: string, actualAt?: string,
): ScheduleTravelClock | undefined {
    if (schedule.allDay || schedule.routeSetupRequired) return undefined;
    const item = withPersonalDepartureAlarm(schedule);
    const actual = actualAt && Number.isFinite(Date.parse(actualAt)) ? actualAt : undefined;
    const estimate = departureAt && Number.isFinite(Date.parse(departureAt)) ? departureAt : undefined;
    const lead = supportsDepartureAlarm(item.travelMode) ? routeArrivalLead(item.route) : 0;
    const at = actual ?? estimate ?? (lead ? arrivalDeadline(item.startAt, lead) : undefined);
    if (!at || !Number.isFinite(Date.parse(at))) return undefined;
    return {
        kind: actual ? "actual" : estimate ? "departure" : "arrival",
        at, clock: formatDayTimelineDeparture(at), day: relativeDay(at, item.startAt),
        label: actual ? "실제 출발" : estimate ? DEPARTURE_TIME_LABEL : "도착 목표",
    };
}

export function getAgendaTravelClock(item: ScheduleItem, metadata = getDayTimelineEventMetadata(item)) {
    return getScheduleTravelClock(item, metadata.departureAt,
        getCalendarActualDeparture(item, getActiveCalendarScheduleCacheMemberId()));
}

export function getAgendaTimeMs(item: ScheduleItem) {
    if (item.allDay || item.routeSetupRequired || !(item.travelMode || item.route || item.myTravelPlan ||
        item.departureSummary || item.myDepartedAt || item.departedAt)) return Date.parse(item.startAt);
    return Date.parse(getAgendaTravelClock(item)?.at ?? item.startAt);
}
