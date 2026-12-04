import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import {
    beginQuickScheduleResume,
    clearQuickScheduleResume,
    readQuickScheduleResume,
    writeQuickScheduleResume,
    type QuickScheduleResumeDraft,
} from "../../quickScheduleResume";

const WRITE_DELAY_MS = 250;

export function useQuickScheduleResume({
    enabled, visible, draft, onRestore,
}: {
    enabled: boolean;
    visible: boolean;
    draft: QuickScheduleResumeDraft | null;
    onRestore: (draft: QuickScheduleResumeDraft) => void;
}) {
    const [connection, setConnection] = useState<{ session: number; owner: number } | null>(null);
    const sessionRef = useRef<number | null>(null);
    const latest = useRef(draft);
    const restore = useRef(onRestore);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hasDraft = useRef(false);
    latest.current = draft;
    restore.current = onRestore;

    const cancelPendingWrite = useCallback(() => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
    }, []);
    const remove = useCallback(() => {
        cancelPendingWrite();
        const session = sessionRef.current;
        sessionRef.current = null;
        if (session !== null) void clearQuickScheduleResume(session).catch(() => undefined);
    }, [cancelPendingWrite]);

    useEffect(() => {
        if (!enabled || !visible || Platform.OS !== "ios") return;
        const session = beginQuickScheduleResume();
        sessionRef.current = session;
        hasDraft.current = false;
        void readQuickScheduleResume(session).then(result => {
            if (!result || sessionRef.current !== session) return;
            hasDraft.current = Boolean(result.draft);
            if (result.draft && !latest.current) restore.current(result.draft);
            setConnection({ session, owner: result.owner });
        }).catch(() => undefined);
        return () => {
            cancelPendingWrite();
            if (sessionRef.current === session) sessionRef.current = null;
        };
    }, [cancelPendingWrite, enabled, visible]);

    const flush = useCallback(() => {
        cancelPendingWrite();
        if (!connection || sessionRef.current !== connection.session) return;
        const current = latest.current;
        if (!current) return;
        const showActivity = !hasDraft.current;
        hasDraft.current = true;
        void writeQuickScheduleResume(connection.session, connection.owner, current, showActivity)
            .catch(() => {
                if (sessionRef.current === connection.session) hasDraft.current = false;
            });
    }, [cancelPendingWrite, connection]);

    useEffect(() => {
        if (!visible || !connection || sessionRef.current !== connection.session) return;
        if (draft && !hasDraft.current) {
            flush();
        } else if (draft) {
            timer.current = setTimeout(flush, WRITE_DELAY_MS);
        } else if (hasDraft.current) {
            hasDraft.current = false;
            void clearQuickScheduleResume(connection.session, true).catch(() => undefined);
        }
        return cancelPendingWrite;
    }, [cancelPendingWrite, connection, draft, flush, visible]);
    useEffect(() => {
        if (!visible || !connection) return;
        const subscription = AppState.addEventListener("change", state => {
            if (state !== "active") flush();
        });
        return () => subscription.remove();
    }, [connection, flush, visible]);

    return remove;
}
