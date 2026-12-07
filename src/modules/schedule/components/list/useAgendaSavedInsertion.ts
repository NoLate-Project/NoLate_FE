import { useLayoutEffect, useState } from "react";
import { Platform } from "react-native";
import { Easing, FadeInDown, LinearTransition, ReduceMotion } from "react-native-reanimated";

const SETTLE_MS = 300;
const ROW_REVEAL_DELAY_MS = 76;

export const savedAgendaReflow = LinearTransition.duration(SETTLE_MS)
    .easing(Easing.out(Easing.cubic))
    .reduceMotion(ReduceMotion.System);

export const savedAgendaRowEntry = FadeInDown.duration(SETTLE_MS - ROW_REVEAL_DELAY_MS)
    .delay(ROW_REVEAL_DELAY_MS)
    .easing(Easing.out(Easing.cubic))
    .withInitialValues({ opacity: 0, transform: [{ translateY: -9 }] })
    .reduceMotion(ReduceMotion.System);

/** Give the revealed calendar a frame to show the old positions before inserting the confirmed row. */
export function useAgendaSavedInsertion({ id, visible, ready, reduceMotion }: {
    id?: string;
    visible: boolean;
    ready: boolean;
    reduceMotion: boolean;
}) {
    const enabled = Platform.OS === "ios" && !reduceMotion;
    const [{ presentedId, insertingId }, setPresentation] = useState<{
        presentedId?: string;
        insertingId?: string;
    }>({ presentedId: visible ? id : undefined });
    const heldId = enabled && id !== presentedId ? id : undefined;

    useLayoutEffect(() => {
        if (!id || id === presentedId) return;
        if (!enabled) {
            setPresentation({ presentedId: id });
            return;
        }
        if (!visible || !ready) return;

        let revealFrame: number | undefined;
        const paintFrame = requestAnimationFrame(() => {
            revealFrame = requestAnimationFrame(() => {
                setPresentation({ presentedId: id, insertingId: id });
            });
        });
        return () => {
            cancelAnimationFrame(paintFrame);
            if (revealFrame !== undefined) cancelAnimationFrame(revealFrame);
        };
    }, [enabled, id, presentedId, ready, visible]);

    useLayoutEffect(() => {
        if (!insertingId) return;
        const finish = setTimeout(() => setPresentation(current => current.insertingId === insertingId
            ? { presentedId: current.presentedId } : current), SETTLE_MS);
        return () => clearTimeout(finish);
    }, [insertingId]);

    return { heldId, insertingId: enabled && visible && id === insertingId ? insertingId : undefined };
}
