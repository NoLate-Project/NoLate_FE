import { isDepartureAlarmRoute } from "./departureAlarmInputs";
import { arrivalDeadline, savedArrivalLead } from "./arrivalLead";
import { newRouteArrivalLead } from "./arrivalLeadPreference";
import { reconcileScheduleRouteTiming } from "./scheduleRouteTiming";
import {
    createSchedule,
    type SchedulePayload,
} from "../../api/schedule";
import { recoverDepartureAlarmsAfterMutation } from "../notification/departureAlarmMutationRecovery";
import type { ScheduleItem } from "./types";

/**
 * Shared mutation boundary for both the manual and Quick schedule forms.
 */
export async function createScheduleForAddItem(
    payload: SchedulePayload,
): Promise<ScheduleItem> {
    let registration = payload;
    const route = payload.route;
    const scheduledTravel = !payload.allDay && !payload.routeSetupRequired && (payload.travelMinutes || isDepartureAlarmRoute(route)) &&
        (payload.travelMode === "CAR" || payload.travelMode === "TRANSIT");
    if (scheduledTravel && (!route || typeof route === "object") && savedArrivalLead(route) === undefined) {
        const lead = await newRouteArrivalLead(route, payload.calendarId ?? payload.category.calendarId);
        const timing = reconcileScheduleRouteTiming({
            route, travelMinutes: payload.travelMinutes, departAt: payload.departAt,
            plannedArrivalAt: payload.startAt, nextArrivalAt: arrivalDeadline(payload.startAt, lead),
        });
        registration = {
            ...payload,
            departAt: timing.departAt,
            travelMinutes: timing.travelMinutes ?? payload.travelMinutes,
            route: { ...(timing.route && typeof timing.route === "object" ? timing.route : {}),
                arrivalLeadMinutes: lead, departureCheckMode: "once" },
        };
    }
    const item = await createSchedule(registration);
    await recoverDepartureAlarmsAfterMutation();
    return item;
}
