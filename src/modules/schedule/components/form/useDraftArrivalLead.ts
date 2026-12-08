import { useEffect, useState, useSyncExternalStore } from "react";
import { savedArrivalLead } from "../../arrivalLead";
import { arrivalLeadRevision, readArrivalLeadDefault, subscribeArrivalLeadPreference } from "../../arrivalLeadPreference";
import { formatRouteClock } from "../../routeInfo";

type LeadDefault = Awaited<ReturnType<typeof readArrivalLeadDefault>>;

/** Ignore a previous category’s response if the user switches before storage resolves. */
export function useArrivalLeadDefault(ready: boolean, categoryId: string | null = null) {
    const revision = useSyncExternalStore(subscribeArrivalLeadPreference, arrivalLeadRevision);
    const [preference, setPreference] = useState<{ categoryId: string | null; value: LeadDefault }>();
    useEffect(() => {
        if (!ready) return;
        let active = true;
        readArrivalLeadDefault(categoryId).then(value => {
            if (active) setPreference({ categoryId, value });
        });
        return () => { active = false; };
    }, [categoryId, ready, revision]);
    return ready && preference?.categoryId === categoryId ? preference.value : undefined;
}

/** Resolve a category default without freezing it into the draft. */
export function useDraftArrivalLead(ready: boolean, route: unknown, categoryId: string | null = null) {
    const saved = savedArrivalLead(route);
    const preference = useArrivalLeadDefault(ready && saved === undefined, categoryId);
    return ready ? saved ?? preference?.minutes ?? 0 : 0;
}

export function arrivalCaption(appointment: Date, minutes: number) {
    if (!minutes) return undefined;
    const arrival = new Date(appointment.getTime() - minutes * 60_000);
    const day = arrival.toDateString() === appointment.toDateString() ? "" : "전날 ";
    return `${day}${formatRouteClock(arrival)} 도착 목표`;
}
