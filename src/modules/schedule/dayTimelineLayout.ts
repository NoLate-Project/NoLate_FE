import { arrivalDeadline, routeArrivalLead } from "./arrivalLead";
import { DEPARTURE_TIME_LABEL, isTmapAlarm, withPersonalDepartureAlarm } from "./departureAlarmInputs";
import { startOfDay } from "../../../lib/util/data";
import { getRouteInfoFromRoute, isRouteInfo, type RouteInfo } from "./routeInfo";
import { resolveSavedDepartureAt } from "./scheduleRouteTiming";
import { canManagePresentedSchedule } from "./schedulePermissions";
import type { ScheduleItem, TravelMode } from "./types";

export const DAY_MINUTES = 24 * 60;
export const DAY_TIMELINE_HOUR_HEIGHT = 50;
export const DAY_TIMELINE_EVENT_GAP = 4;
export const DAY_TIMELINE_MIN_EVENT_HEIGHT = 46;
export const DAY_TIMELINE_MIN_TRAVEL_EVENT_HEIGHT = 64;
export const DAY_TIMELINE_COMPACT_EVENT_HEIGHT = 34;
export const DAY_TIMELINE_END_PADDING = DAY_TIMELINE_MIN_TRAVEL_EVENT_HEIGHT;
export const DAY_TIMELINE_CARD_VERTICAL_PADDING = 5;
export const DAY_TIMELINE_TITLE_LINE_HEIGHT = 18;
export const DAY_TIMELINE_META_LINE_HEIGHT = 14;
export const DAY_TIMELINE_TRAVEL_LINE_HEIGHT = 14;
export const DAY_TIMELINE_EVENT_MAX_FONT_SCALE = 1.5;

export function getDayTimelineEventRows(height: number, fontScale: number) {
    const scale = Math.min(fontScale, DAY_TIMELINE_EVENT_MAX_FONT_SCALE);
    const titleHeight = Math.ceil(DAY_TIMELINE_TITLE_LINE_HEIGHT * scale);
    const metaHeight = Math.ceil(DAY_TIMELINE_META_LINE_HEIGHT * scale);
    const travelHeight = Math.ceil(DAY_TIMELINE_TRAVEL_LINE_HEIGHT * scale);
    const contentHeight = height - DAY_TIMELINE_CARD_VERTICAL_PADDING * 2 - 1;

    return {
        titleHeight,
        metaHeight,
        travelHeight,
        fitsMetadata: contentHeight >= titleHeight + metaHeight,
        fitsTravel: contentHeight >= titleHeight + metaHeight + travelHeight,
    };
}

export type PositionedEvent = {
    item: ScheduleItem;
    startMinute: number;
    endMinute: number;
    visualEndMinute: number;
    height: number;
    lane: number;
    laneCount: number;
};

export function getSingleDayTimelineEntryOffset(
    firstEvent: PositionedEvent | undefined,
    fallbackOffset: number,
) {
    if (!firstEvent) return fallbackOffset;

    const firstHour = Math.floor(firstEvent.startMinute / 60);
    // The hour label is centered on its grid line.
    return Math.max(0, (firstHour - 1) * DAY_TIMELINE_HOUR_HEIGHT - 10);
}

export type TimelineOverlap = {
    events: PositionedEvent[];
    startMinute: number;
    height: number;
};

export function getTimelineDisplayEntries(events: PositionedEvent[], availableWidth: number) {
    const laneLimit = Math.max(1, Math.min(3, Math.floor(availableWidth / 88)));
    const entries: (PositionedEvent | TimelineOverlap)[] = [];
    let index = 0;
    while (index < events.length) {
        const first = events[index++];
        if (first.laneCount <= laneLimit) {
            entries.push(first);
            continue;
        }
        const group = [first];
        let end = first.visualEndMinute;
        while (index < events.length && events[index].startMinute < end) {
            const next = events[index++];
            group.push(next);
            end = Math.max(end, next.visualEndMinute);
        }
        entries.push({ events: group, startMinute: first.startMinute, height: Math.min(48, first.height) });
    }
    return entries;
}

export type DayTimelineEventMetadata = {
    location?: string;
    travelMinutes?: number;
    departureAt?: string;
    travelMode?: TravelMode;
    isTravel: boolean;
};

type DayTimelineLayoutOptions = {
    compact?: boolean;
};

function minuteOfDay(date: Date) {
    return date.getHours() * 60 + date.getMinutes();
}

function validPositiveMinutes(value: unknown) {
    return typeof value === "number" && Number.isFinite(value) && value > 0
        ? Math.round(value)
        : undefined;
}

function validDateString(value?: string) {
    if (!value) return undefined;
    return Number.isNaN(new Date(value).getTime()) ? undefined : value;
}

function firstNonEmpty(...values: Array<string | null | undefined>) {
    for (const value of values) {
        const normalized = value?.trim();
        if (normalized) return normalized;
    }
    return undefined;
}

function inferTravelMode(routeInfo?: RouteInfo): TravelMode | undefined {
    if (!routeInfo) return undefined;
    if (routeInfo.steps.some((step) => step.type === "BUS" || step.type === "SUBWAY")) return "TRANSIT";
    if (routeInfo.steps.some((step) => step.type === "DRIVE")) return "CAR";
    if (routeInfo.steps.some((step) => step.type === "BIKE")) return "BIKE";
    if (routeInfo.steps.some((step) => step.type === "WALK")) return "WALK";
    return "ETC";
}

export function getDayTimelineEventMetadata(schedule: ScheduleItem): DayTimelineEventMetadata {
    const item = withPersonalDepartureAlarm(schedule);
    const routeObject = item.route as Record<string, unknown> | undefined;
    const persistedRouteInfo = isRouteInfo(item.route)
        ? item.route
        : isRouteInfo(routeObject?.routeInfo)
            ? routeObject.routeInfo
            : undefined;
    const routeInfo = getRouteInfoFromRoute(item.route);
    const travelMinutes = validPositiveMinutes(item.travelMinutes)
        ?? validPositiveMinutes(routeInfo?.totalDurationMinutes);
    const travelMode = item.travelMode ?? inferTravelMode(routeInfo);
    const fixedService = Boolean(routeInfo?.intercityJourney);
    // TMAP may recommend leaving immediately or return an exact clock with seconds.
    // Do not derive another clock from the displayed, rounded duration.
    const alarmClock = isTmapAlarm(item.route) ? validDateString(item.departAt) : undefined;
    let departureAt = alarmClock ? new Date(alarmClock).toISOString() : resolveSavedDepartureAt({
        ...item, startAt: arrivalDeadline(item.startAt, routeArrivalLead(item.route)), travelMinutes, travelMode, fixedService, routeInfo,
    })?.toISOString();

    // 이전 버전이 현재 시각으로 저장한 nested routeInfo보다 일정 시각 기반 계산을 우선한다.
    if (!departureAt && (travelMode !== "TRANSIT" || fixedService)) {
        departureAt = validDateString(persistedRouteInfo?.departureTime);
    }
    const summary = item.departureSummary;
    const hasCalendarRecommendation = (travelMode === "TRANSIT" || travelMode === "CAR") && !fixedService &&
        summary !== undefined && String(summary.scheduleId) === item.id &&
        Date.parse(summary.targetArrivalAt) === Date.parse(item.startAt) &&
        Date.parse(summary.recommendedDepartureAt) <= Date.parse(item.startAt);
    if (hasCalendarRecommendation) {
        departureAt = summary.recommendedDepartureAt;
    }

    const locationCandidate = firstNonEmpty(
        item.destination?.name,
        item.locationName?.split(/\s*→\s*/).pop(),
        routeInfo?.destinationName
    );
    const normalizedTitle = item.title.trim().toLocaleLowerCase();
    const location = locationCandidate && !normalizedTitle.includes(locationCandidate.toLocaleLowerCase())
        ? locationCandidate
        : undefined;
    const isTravel = Boolean(
        validDateString(item.departAt) ||
        travelMinutes ||
        routeInfo
    );

    const alarmEnabled = item.myTravelPlan?.notificationEnabled ?? item.notificationEnabled ?? hasCalendarRecommendation;
    if (item.allDay || !alarmEnabled || (travelMode !== "CAR" && travelMode !== "TRANSIT")) {
        return { location, isTravel: false, travelMode };
    }
    return {
        location,
        travelMinutes: hasCalendarRecommendation ? validPositiveMinutes(summary.travelMinutes) : travelMinutes,
        departureAt,
        travelMode,
        isTravel,
    };
}

export function getDayTimelineEventMinimumHeight(
    item: ScheduleItem,
    options: DayTimelineLayoutOptions = {}
) {
    if (options.compact) return DAY_TIMELINE_COMPACT_EVENT_HEIGHT;
    return getDayTimelineEventMetadata(item).isTravel
        ? DAY_TIMELINE_MIN_TRAVEL_EVENT_HEIGHT
        : DAY_TIMELINE_MIN_EVENT_HEIGHT;
}

export function getDayTimelineEventHeight(
    item: ScheduleItem,
    startMinute: number,
    endMinute: number,
    options: DayTimelineLayoutOptions = {}
) {
    const durationHeight = Math.max(1, endMinute - startMinute) / 60 * DAY_TIMELINE_HOUR_HEIGHT
        - DAY_TIMELINE_EVENT_GAP;
    return Math.max(getDayTimelineEventMinimumHeight(item, options), durationHeight);
}

export function buildPositionedEvents(
    items: ScheduleItem[],
    day: string,
    options: DayTimelineLayoutOptions = {}
): PositionedEvent[] {
    const dayStart = startOfDay(day).getTime();
    const nextDay = dayStart + 24 * 60 * 60 * 1000;
    const events = items
        .filter((item) => !item.allDay)
        .flatMap((item) => {
            const rawStart = new Date(item.startAt).getTime();
            const rawEnd = new Date(item.endAt).getTime();
            if (!Number.isFinite(rawStart)) return [];

            const safeRawEnd = Number.isFinite(rawEnd) ? Math.max(rawEnd, rawStart + 60_000) : rawStart + 60_000;
            if (safeRawEnd <= dayStart || rawStart >= nextDay) return [];
            const clippedStart = new Date(Math.max(rawStart, dayStart));
            const clippedEnd = new Date(Math.min(safeRawEnd, nextDay));
            const startMinute = rawStart < dayStart ? 0 : minuteOfDay(clippedStart);
            const rawEndMinute = safeRawEnd >= nextDay ? DAY_MINUTES : minuteOfDay(clippedEnd);
            const endMinute = Math.max(startMinute + 1, rawEndMinute);
            const height = getDayTimelineEventHeight(item, startMinute, endMinute, options);
            const visualDurationMinutes = (height + DAY_TIMELINE_EVENT_GAP)
                / DAY_TIMELINE_HOUR_HEIGHT * 60;

            return [{
                item,
                startMinute,
                endMinute,
                visualEndMinute: startMinute + visualDurationMinutes,
                height,
                lane: 0,
                laneCount: 1,
            }];
        })
        .sort((a, b) => a.startMinute - b.startMinute || a.visualEndMinute - b.visualEndMinute);

    let groupStart = 0;
    while (groupStart < events.length) {
        let groupEnd = groupStart + 1;
        let latestEnd = events[groupStart].visualEndMinute;

        while (groupEnd < events.length && events[groupEnd].startMinute < latestEnd) {
            latestEnd = Math.max(latestEnd, events[groupEnd].visualEndMinute);
            groupEnd += 1;
        }

        const laneEnds: number[] = [];
        for (let index = groupStart; index < groupEnd; index += 1) {
            const event = events[index];
            let lane = laneEnds.findIndex((endMinute) => endMinute <= event.startMinute);
            if (lane < 0) lane = laneEnds.length;
            laneEnds[lane] = event.visualEndMinute;
            event.lane = lane;
        }

        const laneCount = Math.max(1, laneEnds.length);
        for (let index = groupStart; index < groupEnd; index += 1) {
            events[index].laneCount = laneCount;
        }
        groupStart = groupEnd;
    }

    return events;
}

export function formatDayTimelineTimeRange(item: ScheduleItem) {
    const start = formatDayTimelineDeparture(item.startAt);
    if (!start || item.hasEndTime === false) return start;
    const end = formatDayTimelineDeparture(item.endAt);
    if (!end) return start;
    const endText = start.slice(0, 2) === end.slice(0, 2) ? end.slice(3) : end;
    return `${start} - ${endText}`;
}

export function formatDayTimelineDeparture(value?: string) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const meridiem = date.getHours() < 12 ? "오전" : "오후";
    const hour = date.getHours() % 12 || 12;
    return `${meridiem} ${hour}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function getCalendarActualDeparture(item: ScheduleItem, memberId: number | null) {
    return (item.personalTravelEnabled ?? item.travelCollaborationEnabled) === false ? undefined : validDateString(item.myDepartedAt)
        ?? (canManagePresentedSchedule(item, memberId) ? validDateString(item.departedAt) : undefined);
}

/** Deliberately keep the planned clock available to ETA calculations after a member has left. */
export function getCalendarDepartureLabel(item: ScheduleItem, planned: string | undefined, memberId: number | null,
                                          showRecommendation: boolean, nowMs = Date.now()) {
    const actual = getCalendarActualDeparture(item, memberId);
    const date = actual ?? planned;
    const departureText = formatDayTimelineDeparture(date);
    const departurePassed = Boolean(actual || (date && Date.parse(date) < nowMs));
    const recommendsDeparture = showRecommendation && !departurePassed;
    const departureSuffix = DEPARTURE_TIME_LABEL;
    const departureLabel = !departureText ? "" : actual ? `실제 출발 ${departureText}`
        : recommendsDeparture ? `${departureText} ${departureSuffix}` : `${departureText} 출발`;
    return { departureText, departurePassed, recommendsDeparture, departureLabel, departureSuffix };
}
