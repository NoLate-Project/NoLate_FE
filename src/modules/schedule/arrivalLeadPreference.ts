import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAuthMember } from "../auth/authStorage";
import { arrivalLeadOptions, isArrivalLead, savedArrivalLead } from "./arrivalLead";

export const defaultArrivalLead = 10;
type CalendarId = number | null;

function preferenceKey(memberId: number) {
    return `nolate:arrival-lead:${memberId}`;
}

function calendarKey(memberId: number, calendarId: CalendarId) {
    return `${preferenceKey(memberId)}:calendar:${calendarId ?? "personal"}`;
}

export async function readArrivalLeadPreference(memberId?: number): Promise<number> {
    try {
        const id = memberId ?? (await getAuthMember())?.id;
        if (!id) return defaultArrivalLead;
        const value = await AsyncStorage.getItem(preferenceKey(id));
        return arrivalLeadOptions.find(minutes => String(minutes) === value) ?? defaultArrivalLead;
    } catch {
        return defaultArrivalLead;
    }
}

export function saveArrivalLeadPreference(memberId: number, minutes: (typeof arrivalLeadOptions)[number]) {
    return AsyncStorage.setItem(preferenceKey(memberId), String(minutes));
}

export async function readCalendarArrivalLead(memberId: number, calendarId: CalendarId) {
    const stored = await AsyncStorage.getItem(calendarKey(memberId, calendarId));
    const minutes = Number(stored);
    return isArrivalLead(minutes) && stored === String(minutes) ? minutes : undefined;
}

export async function saveCalendarArrivalLead(memberId: number, calendarId: CalendarId, minutes: number | null) {
    const key = calendarKey(memberId, calendarId);
    if (minutes === null) return AsyncStorage.removeItem(key);
    if (!isArrivalLead(minutes)) throw new RangeError("Invalid arrival lead");
    await AsyncStorage.setItem(key, String(minutes));
}

export async function newRouteArrivalLead(route: unknown, calendarId: CalendarId = null) {
    const saved = savedArrivalLead(route);
    if (saved !== undefined) return saved;
    const member = await getAuthMember().catch(() => null);
    if (!member?.id) return defaultArrivalLead;
    const custom = await readCalendarArrivalLead(member.id, calendarId).catch(() => undefined);
    return custom ?? readArrivalLeadPreference(member.id);
}
