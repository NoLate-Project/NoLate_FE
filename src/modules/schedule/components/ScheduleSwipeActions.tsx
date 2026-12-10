import { actions } from "../../theme/actions";
import ScheduleIcon from "./shared/ScheduleIcon";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    View,
    type StyleProp,
    type ViewStyle,
} from "react-native";
import ReanimatedSwipeable, {
    type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import type { ScheduleItem } from "../types";

export type ScheduleSwipeActionCallbacks = {
    onEdit?: () => void;
    onDelete?: () => void;
};

export type ScheduleSwipeActionResolver = (
    item: ScheduleItem,
) => ScheduleSwipeActionCallbacks | undefined;

type Props = ScheduleSwipeActionCallbacks & {
    children: React.ReactNode;
    itemTitle: string;
    containerStyle?: StyleProp<ViewStyle>;
    childrenContainerStyle?: StyleProp<ViewStyle>;
    compact?: boolean;
    dark?: boolean;
};

// The library recreates its imperative methods during renders. Track the row, not the handle.
let activeRow: { dismiss: () => void } | null = null;

/**
 * 일정 카드의 trailing swipe 영역을 통일한다.
 * 한 번에 한 행만 열고, 삭제는 전달받은 확인 흐름을 그대로 호출한다.
 */
export default function ScheduleSwipeActions({
    children,
    itemTitle,
    onEdit,
    onDelete,
    containerStyle,
    childrenContainerStyle,
    compact = false,
    dark = false,
}: Props) {
    const swipeableRef = useRef<SwipeableMethods>(null);
    const [revealed, setRevealed] = useState(false);
    const [opened, setOpened] = useState(false);
    const enabled = Boolean(onEdit || onDelete);
    const editInk = dark ? actions.dark.accent : actions.light.accent;
    const deleteInk = dark ? "#FFAAA3" : "#B42318";
    const row = useMemo(() => ({
        dismiss: () => {
            swipeableRef.current?.reset();
            setRevealed(false);
            setOpened(false);
        },
    }), []);
    useEffect(() => {
        if (!enabled) row.dismiss();
        return () => {
            if (activeRow === row) activeRow = null;
        };
    }, [enabled, row]);

    const beginDrag = useCallback(() => {
        if (activeRow !== row) activeRow?.dismiss();
        activeRow = row;
        setRevealed(true);
    }, [row]);

    const handleWillOpen = useCallback(() => {
        // An older drag can finish after the next row has already started.
        if (activeRow && activeRow !== row) {
            row.dismiss();
            return;
        }
        activeRow = row;
        setRevealed(true);
        setOpened(true);
    }, [row]);

    const handleClose = useCallback(() => {
        if (activeRow === row) activeRow = null;
        setOpened(false);
        setRevealed(false);
    }, [row]);

    const renderRightActions = useCallback(
        (
            _progress: unknown,
            _translation: unknown,
            methods: SwipeableMethods,
        ) => {
            const run = (action?: () => void) => {
                methods.close();
                action?.();
            };

            return (
                <View
                    accessibilityElementsHidden={!opened}
                    importantForAccessibility={
                        opened ? "auto" : "no-hide-descendants"
                    }
                    pointerEvents={opened ? "auto" : "none"}
                    style={[styles.actions, compact && styles.actionsCompact, !revealed && styles.concealed]}
                >
                    {onEdit ? (
                        <Pressable
                            testID="schedule-swipe-edit-action"
                            accessibilityRole="button"
                            accessibilityLabel={`${itemTitle} 수정`}
                            onPress={() => run(onEdit)}
                            style={({ pressed }) => [
                                styles.action,
                                compact && styles.actionCompact,
                                dark ? styles.editDark : styles.editLight,
                                pressed && styles.actionPressed,
                            ]}
                        >
                            <ScheduleIcon
                                name="edit"
                                role="menu"
                                color={editInk}
                            />
                            <Text maxFontSizeMultiplier={1.3} style={[styles.actionLabel, { color: editInk }]}>수정</Text>
                        </Pressable>
                    ) : null}
                    {onDelete ? (
                        <Pressable
                            testID="schedule-swipe-delete-action"
                            accessibilityRole="button"
                            accessibilityLabel={`${itemTitle} 삭제`}
                            onPress={() => run(onDelete)}
                            style={({ pressed }) => [
                                styles.action,
                                compact && styles.actionCompact,
                                dark ? styles.deleteDark : styles.deleteLight,
                                pressed && styles.actionPressed,
                            ]}
                        >
                            <ScheduleIcon
                                name="delete"
                                role="menu"
                                color={deleteInk}
                            />
                            <Text maxFontSizeMultiplier={1.3} style={[styles.actionLabel, { color: deleteInk }]}>삭제</Text>
                        </Pressable>
                    ) : null}
                </View>
            );
        },
        [opened, revealed, dark, editInk, deleteInk, compact, itemTitle, onDelete, onEdit],
    );

    return (
        <ReanimatedSwipeable
            ref={swipeableRef}
            enabled={enabled}
            friction={1.7}
            rightThreshold={compact ? 44 : 52}
            dragOffsetFromRightEdge={14}
            overshootRight={false}
            enableTrackpadTwoFingerGesture
            renderRightActions={enabled ? renderRightActions : undefined}
            onSwipeableOpenStartDrag={beginDrag}
            onSwipeableCloseStartDrag={beginDrag}
            onSwipeableWillOpen={handleWillOpen}
            onSwipeableClose={handleClose}
            containerStyle={[styles.container, containerStyle]}
            childrenContainerStyle={childrenContainerStyle}
        >
            {children}
        </ReanimatedSwipeable>
    );
}

const styles = StyleSheet.create({
    container: {
        overflow: "hidden",
    },
    actions: {
        height: "100%",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingLeft: 8,
    },
    concealed: { opacity: 0 },
    action: {
        width: 58,
        height: 54,
        maxHeight: "100%",
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
    },
    actionsCompact: { paddingLeft: 0 },
    actionCompact: { width: 44, height: 48, borderRadius: 14 },
    editLight: { backgroundColor: actions.light.selected },
    editDark: { backgroundColor: actions.dark.selected },
    deleteLight: { backgroundColor: "#FFE9E6" },
    deleteDark: { backgroundColor: "#4A282A" },
    actionPressed: { opacity: 0.68 },
    actionLabel: { fontSize: 12, lineHeight: 15, fontWeight: "600" },
});
