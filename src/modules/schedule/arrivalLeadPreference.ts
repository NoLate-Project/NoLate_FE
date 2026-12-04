import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAuthMember } from "../auth/authStorage";
import { arrivalLeadOptions, routeArrivalLead } from "./arrivalLead";

export const defaultArrivalLead = 10;

function preferenceKey(memberId: number) {
    return `nolate:arrival-lead:${memberId}`;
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

export function newRouteArrivalLead(route: unknown) {
    if (route && typeof route === "object" && "arrivalLeadMinutes" in route) {
        return Promise.resolve(routeArrivalLead(route));
    }
    return readArrivalLeadPreference();
}
