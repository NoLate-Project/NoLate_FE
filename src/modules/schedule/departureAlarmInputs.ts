import { isWgs84Coordinate } from "../map/tmapApiCore";
import type { Place, ScheduleItem, TravelMode } from "./types";

export const DEPARTURE_TIME_LABEL = "예상 출발";

export function isTmapAlarm(route: unknown): boolean {
    return isDepartureAlarmRoute(route) && !!route && typeof route === "object" &&
        "departureProvider" in route && route.departureProvider === "TMAP";
}

/** Shared schedules may carry the member's alarm only in myTravelPlan. */
export function withPersonalDepartureAlarm(item: ScheduleItem): ScheduleItem {
    const plan = item.myTravelPlan;
    if (!plan || plan.status !== "READY" || String(plan.scheduleId) !== item.id || !isDepartureAlarmRoute(plan.route)) return item;
    return {
        ...item,
        travelMode: plan.travelMode ?? undefined,
        notificationEnabled: plan.notificationEnabled ?? item.notificationEnabled,
        travelMinutes: plan.travelMinutes ?? undefined,
        departAt: plan.departAt ?? undefined,
        route: plan.route,
    };
}

export function isDepartureAlarmRoute(route: unknown): boolean {
    return !!route && typeof route === "object" && "departureAlarmOnly" in route && route.departureAlarmOnly === true;
}

export function hasAlarmPlaces(origin?: Place | null, destination?: Place | null) {
    return [origin, destination].every(place => typeof place?.lat === "number" &&
        typeof place.lng === "number" && isWgs84Coordinate(place.lat, place.lng));
}

export function supportsDepartureAlarm(mode?: TravelMode | null) {
    return mode === "CAR" || mode === "TRANSIT";
}

export function alarmRoute(arrivalLeadMinutes: number, importedTicket?: unknown) {
    return { departureAlarmOnly: true, departureCheckMode: "once", arrivalLeadMinutes,
        ...(importedTicket ? { schemaVersion: 3, importedTicket } : {}) };
}
