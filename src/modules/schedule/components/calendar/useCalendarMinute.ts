import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** Keep the calendar clock on the local minute boundary and refresh it on foreground. */
export function useCalendarMinute(enabled = true) {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        if (!enabled) return;
        let timer: ReturnType<typeof setTimeout>;
        const refresh = () => {
            setNow(new Date());
            clearTimeout(timer);
            timer = setTimeout(refresh, 60_000 - (Date.now() % 60_000) + 24);
        };
        refresh();
        const subscription = AppState.addEventListener("change", state => {
            if (state === "active") refresh();
        });
        return () => {
            clearTimeout(timer);
            subscription.remove();
        };
    }, [enabled]);

    return now;
}
