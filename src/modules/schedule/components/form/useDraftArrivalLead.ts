import { useEffect, useState, useSyncExternalStore } from "react";
import { savedArrivalLead } from "../../arrivalLead";
import { arrivalLeadRevision, newRouteArrivalLead, subscribeArrivalLeadPreference } from "../../arrivalLeadPreference";
import { formatRouteClock } from "../../routeInfo";

/** Resolve a category default without freezing it into the draft. */
export function useDraftArrivalLead(ready: boolean, route: unknown, categoryId: string | null = null) {
    const saved = savedArrivalLead(route);
    const revision = useSyncExternalStore(subscribeArrivalLeadPreference, arrivalLeadRevision);
    const [preference, setPreference] = useState<{ categoryId: string | null; minutes: number }>();
    useEffect(() => {
        if (!ready || saved !== undefined) return;
        let active = true;
        newRouteArrivalLead(undefined, categoryId).then(minutes => {
            if (active) setPreference({ categoryId, minutes });
        });
        return () => { active = false; };
    }, [categoryId, ready, saved, revision]);
    return ready ? saved ?? (preference?.categoryId === categoryId ? preference.minutes : 0) : 0;
}

export function arrivalCaption(appointment: Date, minutes: number) {
    if (!minutes) return undefined;
    const arrival = new Date(appointment.getTime() - minutes * 60_000);
    const day = arrival.toDateString() === appointment.toDateString() ? "" : "전날 ";
    return `${day}${formatRouteClock(arrival)} 도착 목표`;
}
