import { useEffect, useMemo, useState } from "react";

import type { ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { getWritableScheduleCalendars } from "../../calendarPermissions";
import { isCategoryAvailableForScheduleCreation } from "../../calendarScope";
import { canWriteScheduleCategory } from "../../categoryPermissions";
import type { ScheduleCategory } from "../../types";

export type ScheduleCreationOptions = {
    calendars?: ScheduleCalendar[];
    initialCalendarId?: number | null;
    categories?: ScheduleCategory[];
    defaultCategory?: ScheduleCategory;
    visible: boolean;
};

/** 쓰기 권한이 있는 카테고리만 남기고 같은 식별자가 반복되면 첫 항목만 유지한다. */
function resolveWritableCategories(
    categories: ScheduleCategory[] | undefined,
    defaultCategory: ScheduleCategory | undefined,
) {
    const available = categories ?? (defaultCategory ? [defaultCategory] : []);
    const seenIds = new Set<string>();

    return available.filter(category => {
        if (!canWriteScheduleCategory(category) || seenIds.has(category.id)) return false;
        seenIds.add(category.id);
        return true;
    });
}

/** 직접 입력과 빠른 일정에서 동일한 권한으로 캘린더와 카테고리를 선택한다. */
export function useScheduleCreationDestination({
    categories,
    calendars,
    initialCalendarId,
    defaultCategory,
    visible,
}: ScheduleCreationOptions) {
    const available = useMemo(() => resolveWritableCategories(categories, defaultCategory), [categories, defaultCategory]);
    const writableCalendars = useMemo(() => getWritableScheduleCalendars(calendars ?? []), [calendars]);
    const [selectedCategoryId, setSelectedCategoryId] = useState("");
    const [chosenCalendar, setChosenCalendar] = useState<number | null | undefined>();
    // Category ids are globally unique. Restore the matching calendar when returning from route editing.
    const restored = available.find(category => category.id === selectedCategoryId);
    const joined = useMemo(() => new Set(calendars?.map(calendar => calendar.id)), [calendars]);
    const categoryScope = (category?: ScheduleCategory) =>
        category?.shared && category.calendarId != null && !joined.has(category.calendarId)
            ? null : category?.calendarId ?? null;
    const calendarId = chosenCalendar !== undefined ? chosenCalendar
        : restored ? categoryScope(restored)
        : initialCalendarId !== undefined ? initialCalendarId : categoryScope(defaultCategory);
    const writableCategories = useMemo(() => {
        if (!calendars) return available;
        if (calendarId !== null && !writableCalendars.some(item => item.id === calendarId)) return [];
        return available.filter(category => isCategoryAvailableForScheduleCreation(category, calendarId ?? "personal", joined));
    }, [available, calendarId, calendars, joined, writableCalendars]);
    const selectedCategory = writableCategories.find(category => category.id === selectedCategoryId)
        ?? writableCategories.find(category => category.id === defaultCategory?.id)
        ?? writableCategories[0];
    const selectCalendar = (id: number | null) => {
        if (id === calendarId) return;
        setChosenCalendar(id);
        setSelectedCategoryId("");
    };
    useEffect(() => {
        if (!visible) setChosenCalendar(undefined);
    }, [visible]);
    return {
        calendarId,
        selectCalendar,
        writableCalendars,
        writableCategories,
        selectedCategory,
        selectedCategoryId: selectedCategory?.id ?? "",
        setSelectedCategoryId,
    };
}
