import { useCallback, useEffect, useRef } from 'react';
import { primeRouteDetailAdvertising, showScheduleSavedInterstitialIfEligible } from './routeDetailInterstitial';

/** A successful manual/quick save arms exactly one completion opportunity; cancellation never does. */
export function useScheduleSaveAdvertising(focused: boolean, editorVisible: boolean) {
    const pending = useRef(false);
    const alive = useRef(true);
    const current = useRef({ focused, editorVisible });
    current.current = { focused, editorVisible };
    useEffect(() => { alive.current = true; return () => { alive.current = false; pending.current = false; }; }, []);
    useEffect(() => { if (!focused) pending.current = false; }, [focused]);
    useEffect(() => {
        if (!focused || !editorVisible) return;
        primeRouteDetailAdvertising().catch(() => undefined);
        const timer = setInterval(() => { primeRouteDetailAdvertising(false, 30_000).catch(() => undefined); }, 30_000);
        return () => clearInterval(timer);
    }, [focused, editorVisible]);
    const saved = useCallback(() => { if (alive.current && current.current.focused) pending.current = true; }, []);
    const closed = useCallback(() => {
        if (!pending.current) return;
        pending.current = false;
        // Let the editor's close commit finish. Never await ad loading or delay saving data.
        requestAnimationFrame(() => {
            const eligible = () => alive.current && current.current.focused && !current.current.editorVisible;
            if (eligible()) showScheduleSavedInterstitialIfEligible({ isStillEligible: eligible }).catch(() => undefined);
        });
    }, []);
    return { saved, closed };
}
