// The appointment stays on the calendar. Only the route search uses the earlier deadline.
export const arrivalLeadOptions = [0, 5, 10] as const;

export function routeArrivalLead(route: unknown): number {
    if (!route || typeof route !== "object" || !("arrivalLeadMinutes" in route)) return 0;
    const value = route.arrivalLeadMinutes;
    return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 60 ? value : 0;
}

export function arrivalDeadline(appointment: string, minutes: number): string {
    if (!minutes || !Number.isFinite(Date.parse(appointment))) return appointment;
    return new Date(Date.parse(appointment) - minutes * 60_000).toISOString();
}
