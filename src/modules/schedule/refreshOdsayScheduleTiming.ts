import { reconcileScheduleRouteTiming } from "./scheduleRouteTiming";
import type { Place } from "./types";

type TimingInput = Parameters<typeof reconcileScheduleRouteTiming>[0] & { origin?: Place; destination?: Place };

/** Legacy schedule drafts may have saved clocks. Provider checks belong to the alarm worker. */
export async function refreshOdsayScheduleTiming(input: TimingInput) {
    const estimate = reconcileScheduleRouteTiming(input);
    return { ...estimate, travelMinutes: estimate.travelMinutes ?? input.travelMinutes };
}
