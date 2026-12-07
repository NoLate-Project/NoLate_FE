import { useCallback, useMemo, useState } from "react";
import { Gesture } from "react-native-gesture-handler";
import {
    cancelAnimation,
    Easing,
    runOnJS,
    runOnUI,
    type SharedValue,
    useSharedValue,
    withTiming,
} from "react-native-reanimated";
import { getMonthAgendaGestureTarget, MONTH_AGENDA_GESTURE } from "../../calendarMotion";

export function useAgendaSheetMotion({
    restingTop, expandedTop, reduceMotion,
}: {
    restingTop: SharedValue<number>;
    expandedTop: SharedValue<number>;
    reduceMotion: boolean;
}) {
    const [expanded, setExpanded] = useState(false);
    const progress = useSharedValue(0);
    const viewportExpanded = useSharedValue(false);
    const requestedTarget = useSharedValue(0);
    const dragStart = useSharedValue(0);
    const dragging = useSharedValue(false);

    const settle = useCallback((target: number, animated: boolean) => {
        "worklet";
        requestedTarget.value = target;
        const distance = Math.abs(target - progress.value);
        if (!animated || reduceMotion || distance < 0.001) {
            cancelAnimation(progress);
            progress.value = target;
            viewportExpanded.value = target === 1;
            runOnJS(setExpanded)(target === 1);
            return;
        }

        viewportExpanded.value = true;
        progress.value = withTiming(target, {
            duration: 145 + Math.round(115 * distance),
            easing: Easing.bezier(0.22, 0.5, 0.3, 1),
        }, finished => {
            if (!finished) return;
            viewportExpanded.value = target === 1;
            runOnJS(setExpanded)(target === 1);
        });
    }, [progress, reduceMotion, requestedTarget, viewportExpanded]);

    const request = useCallback((next: boolean, animated = true) => {
        runOnUI(settle)(next ? 1 : 0, animated);
    }, [settle]);

    const toggle = useCallback(() => {
        runOnUI(() => {
            "worklet";
            settle(1 - requestedTarget.value, true);
        })();
    }, [requestedTarget, settle]);

    const pan = useMemo(() => Gesture.Pan()
        .activeOffsetY([-MONTH_AGENDA_GESTURE.activationDistance, MONTH_AGENDA_GESTURE.activationDistance])
        .failOffsetX([-MONTH_AGENDA_GESTURE.activationDistance, MONTH_AGENDA_GESTURE.activationDistance])
        .maxPointers(1)
        .cancelsTouchesInView(true)
        .withTestId("agenda-sheet-pan")
        .onTouchesDown((event, manager) => {
            if (event.numberOfTouches > 1) manager.fail();
        })
        .onStart(() => {
            cancelAnimation(progress);
            dragStart.value = progress.value;
            dragging.value = true;
        })
        .onUpdate(event => {
            if (reduceMotion) return;
            const travel = restingTop.value - expandedTop.value;
            if (travel <= 0) return;
            const next = Math.max(0, Math.min(1, dragStart.value - event.translationY / travel));
            if (next > 0) viewportExpanded.value = true;
            progress.value = next;
        })
        .onEnd((event, success) => {
            if (!success) return;
            const direction = getMonthAgendaGestureTarget(event.translationY, event.velocityY / 1000);
            const target = direction === "expand" ? 1 : direction === "collapse" ? 0 : requestedTarget.value;
            settle(target, true);
        })
        .onFinalize((_event, success) => {
            if (!dragging.value) return;
            dragging.value = false;
            if (!success) settle(requestedTarget.value, true);
        }), [dragStart, dragging, expandedTop, progress, reduceMotion, requestedTarget, restingTop, settle, viewportExpanded]);

    return { expanded, pan, progress, request, toggle, viewportExpanded };
}
