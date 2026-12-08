import { useEffect, useRef, useState } from "react";
import { Animated } from "react-native";

import { useScheduleCreationDestination, type ScheduleCreationOptions } from "./useScheduleCreationDestination";

export function useQuickScheduleCategorySelection(options: ScheduleCreationOptions) {
    const destination = useScheduleCreationDestination(options);
    const [previewCategoryPickerOpen, setPreviewCategoryPickerOpen] = useState(false);
    const previewCategoryChevronAnim = useRef(new Animated.Value(0)).current;
    const previewCategoryChevronRotation = previewCategoryChevronAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "180deg"],
    });
    const previewCategoryPickerMarginBottom = previewCategoryChevronAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-12, 0],
    });
    const previewCategoryPickerPaddingTop = previewCategoryChevronAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 6],
    });

    useEffect(() => {
        const animation = previewCategoryPickerOpen
            ? Animated.spring(previewCategoryChevronAnim, {
                toValue: 1,
                useNativeDriver: false,
                damping: 18,
                stiffness: 160,
                mass: 0.8,
            })
            : Animated.timing(previewCategoryChevronAnim, {
                toValue: 0,
                duration: 200,
                useNativeDriver: false,
            });
        animation.start();
        return () => animation.stop();
    }, [previewCategoryChevronAnim, previewCategoryPickerOpen]);

    useEffect(() => {
        if (destination.writableCategories.length === 0) setPreviewCategoryPickerOpen(false);
    }, [destination.writableCategories.length]);

    return {
        ...destination,
        selectCalendar: (id: number | null) => {
            setPreviewCategoryPickerOpen(false);
            destination.selectCalendar(id);
        },
        previewCategoryChevronRotation,
        previewCategoryPickerMarginBottom,
        previewCategoryPickerOpen,
        previewCategoryPickerPaddingTop,
        setPreviewCategoryPickerOpen,
    };
}
