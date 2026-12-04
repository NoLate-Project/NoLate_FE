import type { ScheduleDepartureStatus } from "../../api/schedule";
import { getDayTimelineEventMetadata } from "./dayTimelineLayout";
import { getFreshDepartureTiming, resolveScheduleDetailDepartureTiming } from "./effectiveTransitRoutePresentation";
import type { ScheduleItem } from "./types";

export type ScheduleAlarmEstimate = {
    scheduleStartAt: string;
    departureAt?: string;
    travelMinutes?: number;
};

/** The form edits appointment times to the minute, including appointments imported with seconds. */
export function matchesAlarmAppointment(scheduleStartAt: string, formStartAt: Date): boolean {
    return Math.floor(Date.parse(scheduleStartAt) / 60_000) === Math.floor(formStartAt.getTime() / 60_000);
}

/** The reminder may retain an earlier departure after the provider's travel estimate expires. */
export function getScheduleAlarmEstimate(item: ScheduleItem, departureStatus?: ScheduleDepartureStatus): ScheduleAlarmEstimate {
    const status = String(departureStatus?.scheduleId) === item.id ? departureStatus : undefined;
    const saved = getDayTimelineEventMetadata(item);
    const { recommendedDepartureAt } = resolveScheduleDetailDepartureTiming({
        status,
        savedRecommendedDepartureAt: saved.departureAt ? new Date(saved.departureAt) : undefined,
        isInspectingTravelPlan: false,
    });
    return {
        scheduleStartAt: item.startAt,
        departureAt: recommendedDepartureAt?.toISOString(),
        travelMinutes: getAlarmTravelMinutes(item, status, recommendedDepartureAt),
    };
}

export function getAlarmTravelMinutes(item: ScheduleItem, status?: ScheduleDepartureStatus, departure?: Date) {
    if (!departure) return undefined;
    const fresh = String(status?.scheduleId) === item.id ? getFreshDepartureTiming(status) : undefined;
    if (fresh?.recommendedDepartureAt.getTime() === departure.getTime()) return fresh.travelMinutes;
    const plan = item.myTravelPlan ?? item;
    if (Date.parse(plan.departAt ?? "") === departure.getTime() && typeof plan.travelMinutes === "number"
        && Number.isFinite(plan.travelMinutes) && plan.travelMinutes > 0) return plan.travelMinutes;
    return undefined;
}
