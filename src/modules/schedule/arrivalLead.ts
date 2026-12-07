// Keep the appointment on the calendar and move only the arrival deadline.
export const arrivalLeadOptions = [0, 5, 10] as const;
export const maxArrivalLead = 12 * 60;

export function isArrivalLead(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= maxArrivalLead;
}

export function savedArrivalLead(route: unknown): number | undefined {
    if (!route || typeof route !== "object" || !("arrivalLeadMinutes" in route)) return undefined;
    return isArrivalLead(route.arrivalLeadMinutes) ? route.arrivalLeadMinutes : undefined;
}

export function routeArrivalLead(route: unknown): number {
    return savedArrivalLead(route) ?? 0;
}

export function arrivalLeadLabel(minutes: number): string {
    if (minutes === 0) return "시작 시각";
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return [hours && `${hours}시간`, rest && `${rest}분`].filter(Boolean).join(" ") + " 전";
}

export function arrivalDeadline(appointment: string, minutes: number): string {
    if (!minutes || !Number.isFinite(Date.parse(appointment))) return appointment;
    return new Date(Date.parse(appointment) - minutes * 60_000).toISOString();
}
