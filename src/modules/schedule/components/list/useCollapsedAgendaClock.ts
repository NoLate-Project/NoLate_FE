import { useEffect, useRef, useState } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";
import { useSystemReduceMotion } from "../../../performance/useSystemReduceMotion";
import { AGENDA_SHEET_CONTENT_TOP } from "./ScheduleAgendaViews.styles";

/** Reveal the current-time row in the compact viewport without interrupting a manual scroll. */
export function useCollapsedAgendaClock({ selectedDay, enabled, index, scrollRef }: {
    selectedDay: string;
    enabled: boolean;
    index: number;
    scrollRef: React.RefObject<ScrollView | null>;
}) {
    const reduceMotion = useSystemReduceMotion();
    const [viewportHeight, setViewportHeight] = useState(0);
    const [markerFrame, setMarkerFrame] = useState<{ day: string; index: number; top: number; height: number }>();
    const scrollOffset = useRef({ day: selectedDay, y: 0 });
    const follow = useRef({ positioned: false, manuallyScrolled: false });

    useEffect(() => {
        follow.current = { positioned: false, manuallyScrolled: false };
    }, [enabled, selectedDay]);

    useEffect(() => {
        if (!enabled || !viewportHeight || !markerFrame || markerFrame.day !== selectedDay ||
            markerFrame.index !== index || follow.current.manuallyScrolled) return;

        const current = scrollOffset.current.day === selectedDay ? scrollOffset.current.y : 0;
        const top = markerFrame.top + AGENDA_SHEET_CONTENT_TOP;
        const bottom = top + markerFrame.height;
        const target = Math.max(0, Math.min(top, Math.max(current, bottom - viewportHeight)));
        if (Math.abs(target - current) > 1) {
            scrollRef.current?.scrollTo({ y: target, animated: follow.current.positioned && !reduceMotion });
        }
        follow.current.positioned = true;
    }, [enabled, index, markerFrame, reduceMotion, scrollRef, selectedDay, viewportHeight]);

    return {
        onMarkerLayout: (event: LayoutChangeEvent) => {
            const { y, height } = event.nativeEvent.layout;
            setMarkerFrame({ day: selectedDay, index, top: y, height });
        },
        onViewportLayout: (event: LayoutChangeEvent) => setViewportHeight(event.nativeEvent.layout.height),
        onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
            scrollOffset.current = { day: selectedDay, y: event.nativeEvent.contentOffset.y };
        },
        onScrollBeginDrag: () => { if (enabled) follow.current.manuallyScrolled = true; },
    };
}
