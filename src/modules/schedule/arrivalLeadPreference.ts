import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAuthMember } from "../auth/authStorage";
import { arrivalLeadOptions, isArrivalLead, savedArrivalLead } from "./arrivalLead";

export const defaultArrivalLead = 10;
const preferenceListeners = new Set<() => void>();
let revision = 0;

export function subscribeArrivalLeadPreference(listener: () => void) {
    preferenceListeners.add(listener);
    return () => { preferenceListeners.delete(listener); };
}

export function arrivalLeadRevision() {
    return revision;
}

function notifyPreferenceChange() {
    revision++;
    preferenceListeners.forEach(listener => listener());
}

function preferenceKey(memberId: number) {
    return `nolate:arrival-lead:${memberId}`;
}

// A category keeps its identity when renamed or moved to another calendar.
function categoryKey(memberId: number, categoryId: string) {
    if (!categoryId.trim()) throw new RangeError("Missing category id");
    return `${preferenceKey(memberId)}:category:${categoryId}`;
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

export async function saveArrivalLeadPreference(memberId: number, minutes: (typeof arrivalLeadOptions)[number]) {
    await AsyncStorage.setItem(preferenceKey(memberId), String(minutes));
    notifyPreferenceChange();
}

export async function readCategoryArrivalLead(memberId: number, categoryId: string) {
    const stored = await AsyncStorage.getItem(categoryKey(memberId, categoryId));
    const minutes = Number(stored);
    return isArrivalLead(minutes) && stored === String(minutes) ? minutes : undefined;
}

export async function saveCategoryArrivalLead(memberId: number, categoryId: string, minutes: number | null) {
    const key = categoryKey(memberId, categoryId);
    if (minutes === null) {
        await AsyncStorage.removeItem(key);
    } else {
        if (!isArrivalLead(minutes)) throw new RangeError("Invalid arrival lead");
        await AsyncStorage.setItem(key, String(minutes));
    }
    notifyPreferenceChange();
}

export async function newRouteArrivalLead(route: unknown, categoryId?: string | null) {
    const saved = savedArrivalLead(route);
    if (saved !== undefined) return saved;
    return (await readArrivalLeadDefault(categoryId)).minutes;
}

export async function readArrivalLeadDefault(categoryId?: string | null) {
    const member = await getAuthMember().catch(() => null);
    const custom = member?.id && categoryId
        ? await readCategoryArrivalLead(member.id, categoryId).catch(() => undefined)
        : undefined;
    if (custom !== undefined) return { minutes: custom, source: "category" as const };
    const minutes = member?.id ? await readArrivalLeadPreference(member.id) : defaultArrivalLead;
    return { minutes, source: "app" as const };
}
