import type { Place, ScheduleItem } from '../types';
import { hasAlarmPlaces } from '../departureAlarmInputs';
import { hasPersistableScheduleRoute } from '../scheduleRouteTiming';

/** Includes saved legacy personal plans, which can have departure jobs without route JSON. */
export function hasStartReminderRoute(item: {
    route?: unknown; travelMinutes?: number; travelMode?: ScheduleItem['travelMode']; origin?: Place; destination?: Place;
}) {
    if (hasPersistableScheduleRoute(item.route, item.travelMinutes, item.origin, item.destination)) return true;
    return item.route == null && typeof item.travelMinutes === 'number' && item.travelMinutes > 0 &&
        item.travelMode != null && hasAlarmPlaces(item.origin, item.destination);
}
