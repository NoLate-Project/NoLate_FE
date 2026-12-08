import { NativeModules, Platform } from "react-native";
import type { QuickSchedulePreviewDraft, QuickSchedulePreviewField } from "./quickScheduleDraft";
import type { ScheduleAlertMode } from "./types";

export type QuickScheduleResumeDraft = {
    source: string;
    preview?: QuickSchedulePreviewDraft;
    categoryId?: string;
    editing?: { field: QuickSchedulePreviewField; value: string; alertMode: ScheduleAlertMode; end?: boolean };
};

type NativeDraftStore = {
    readQuickDraft(): Promise<string | null>;
    writeQuickDraft(json: string, showActivity: boolean): Promise<boolean>;
    clearQuickDraft(): Promise<boolean>;
    getQuickCalendarVisibility?(): Promise<boolean>;
    setQuickCalendarVisibility?(enabled: boolean): Promise<boolean>;
};

function nativeStore(): NativeDraftStore | undefined {
    const store = Platform.OS === "ios" ? NativeModules.NoLateWidget as Partial<NativeDraftStore> | undefined : undefined;
    return store?.readQuickDraft && store.writeQuickDraft && store.clearQuickDraft
        ? store as NativeDraftStore : undefined;
}

let generation = 0;
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const current = queue.then(job);
    queue = current.catch(() => undefined);
    return current;
}

export function beginQuickScheduleResume(): number {
    generation += 1;
    return generation;
}

export async function readQuickScheduleResume(session: number) {
    const store = nativeStore();
    if (!store) return null;
    const { getAuthMember } = require("../auth/authStorage") as typeof import("../auth/authStorage");
    const owner = (await getAuthMember())?.id;
    if (!owner || session !== generation) return null;
    return enqueue(async () => {
        if (session !== generation) return null;
        const json = await store.readQuickDraft();
        if (!json) return { owner, draft: null };
        try {
            const record = JSON.parse(json);
            if (record.version === 1 && record.owner === owner &&
                typeof record.draft?.source === "string" &&
                (record.draft.source.trim() || record.draft.preview?.title)) {
                return { owner, draft: record.draft as QuickScheduleResumeDraft };
            }
        } catch {
            // An unreadable draft can be replaced by the next new entry.
        }
        await store.clearQuickDraft();
        return { owner, draft: null };
    });
}

export function writeQuickScheduleResume(
    session: number,
    owner: number,
    draft: QuickScheduleResumeDraft,
    showActivity: boolean,
) {
    return enqueue(async () => {
        if (session !== generation) return;
        await nativeStore()?.writeQuickDraft(JSON.stringify({ version: 1, owner, draft }), showActivity);
    });
}

export function clearQuickScheduleResume(session?: number, keepSession = false) {
    if (session !== undefined && session !== generation) return Promise.resolve();
    if (!keepSession) generation += 1;
    return enqueue(async () => {
        await nativeStore()?.clearQuickDraft();
    });
}

export function quickCalendarVisibility(): Promise<boolean | undefined> {
    return nativeStore()?.getQuickCalendarVisibility?.() ?? Promise.resolve(undefined);
}

export function setQuickCalendarVisibility(enabled: boolean) {
    return enqueue(async () => nativeStore()?.setQuickCalendarVisibility?.(enabled));
}
