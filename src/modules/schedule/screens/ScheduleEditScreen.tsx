import { formatRouteDuration } from "../routeInfo";
import { getTravelModeLabel } from "../travelMode";
import { departureText } from "../components/form/ScheduleTimeEditor";
import ScheduleStartReminderRow from "../components/form/ScheduleStartReminderRow";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Calendar } from "react-native-calendars";
import { useReducedMotion } from "react-native-reanimated";
import "../components/calendar/calendarKoreanLocale";

import { BrandedLoadingState } from "../../../ui/BrandedLoader";
import CategoryLoadErrorBanner from "../components/form/CategoryLoadErrorBanner";
import CategoryPickerRow from "../components/form/CategorySelectBox";
import LocationInputRow from "../components/form/LocationInputRow";
import NotificationSettingsCard from "../components/form/NotificationSettingsCard";
import { ScheduleRouteDraftNotice } from "../components/form/ScheduleRouteDraftNotice";
import { getScheduleRouteCardScrollOffset } from "../components/form/scheduleRouteCardPosition";
import { scheduleFormCategoryManagerRoute, useCategoryManagementReturn } from "../components/form/useCategoryManagementReturn";
import ScheduleCalendarSelectBox from "../components/form/ScheduleCalendarSelectBox";
import { getWritableScheduleCategories } from "../categoryPermissions";
import styles from "./ScheduleEditScreen.styles";
import { useScheduleFormGroup } from "../components/form/ScheduleFormGroup";
import ScheduleDateTimeFields from "../components/form/ScheduleDateTimeFields";
import { mergeDateTime,
    type ScheduleEditScreenProps } from "./scheduleEditPresentation";
import { useScheduleEditScreen } from "./useScheduleEditScreen";


/** 일정의 기본 정보·시간·경로·알림을 편집하는 화면을 렌더링합니다. */
export default function ScheduleEdit(props: ScheduleEditScreenProps) {
    const screen = useScheduleEditScreen(props);
    const { group: formGroup, divider } = useScheduleFormGroup();
    const { fontScale, height, width } = useWindowDimensions();
    const largeText = fontScale > 1.35;
    const reduceMotion = useReducedMotion();
    const categoryTriggerRef = useRef<View>(null);
    const openCategoryManagement = useCategoryManagementReturn(categoryTriggerRef, !screen.unavailable);
    const formOffsetRef = useRef(0);
    const memoInputRef = useRef<TextInput>(null);
    const routeButtonRef = useRef<React.ComponentRef<typeof Pressable>>(null);
    const routeSectionRef = useRef<View>(null);
    const handledRouteReturn = useRef<string | undefined>(undefined);
    const routeHighlight = useRef(new Animated.Value(0)).current;
    const routeReturn = screen.unavailable ? undefined : screen.routeReturn;
    const routeScrollRef = screen.unavailable ? undefined : screen.editScrollRef;
    const usesMultilineTitle = Platform.OS === "ios" && largeText;
    const [multilineTitleMounted, setMultilineTitleMounted] = useState(false);
    const [venueFocused, setVenueFocused] = useState(false);
    const [calendarPickerOpen, setCalendarPickerOpen] = useState(false);
    const titleFieldReady = !usesMultilineTitle || multilineTitleMounted;

    useEffect(() => {
        if (!props.initialFocusMemo || !routeScrollRef) return;
        const subscription = Keyboard.addListener("keyboardDidShow", () => {
            if (memoInputRef.current?.isFocused()) routeScrollRef.current?.scrollToEnd({ animated: false });
            subscription.remove();
        });
        return () => subscription.remove();
    }, [props.initialFocusMemo, routeScrollRef]);

    useEffect(() => {
        if (!usesMultilineTitle) setMultilineTitleMounted(false);
    }, [usesMultilineTitle]);

    useEffect(() => {
        if (!routeReturn || handledRouteReturn.current === routeReturn.sessionId) return;
        handledRouteReturn.current = routeReturn.sessionId;
        if (routeReturn.changed && !reduceMotion) {
            routeHighlight.setValue(0.65);
            Animated.timing(routeHighlight, { toValue: 0, duration: 160, useNativeDriver: true, isInteraction: false }).start();
        }
        let active = true;
        const frame = requestAnimationFrame(() => {
            const button = routeButtonRef.current;
            if (!button) return;
            const focus = () => {
                if (active && routeButtonRef.current === button) AccessibilityInfo.sendAccessibilityEvent?.(button, "focus");
            };
            const scroll = routeScrollRef?.current;
            const viewport = scroll?.getNativeScrollRef();
            const section = routeSectionRef.current;
            if (!routeReturn.changed || !scroll || !viewport || !section) {
                focus();
                return;
            }
            viewport.measureInWindow((_x, top, _w, viewportHeight) => {
                section.measureInWindow((_left, y, _width, sectionHeight) => {
                    if (!active || routeButtonRef.current !== button) return;
                    const current = formOffsetRef.current;
                    const target = getScheduleRouteCardScrollOffset(current, top, viewportHeight, y, sectionHeight);
                    if (target !== current) {
                        formOffsetRef.current = target;
                        scroll.scrollTo({ y: target, animated: false });
                        requestAnimationFrame(focus);
                    } else {
                        focus();
                    }
                });
            });
        });
        return () => {
            active = false;
            cancelAnimationFrame(frame);
            routeHighlight.stopAnimation();
            routeHighlight.setValue(0);
        };
    }, [reduceMotion, routeHighlight, routeReturn, routeScrollRef]);
    if (screen.unavailable) {
        const { loading, error, backgroundStyle, topInset, colors, requestClose, retry } = screen.unavailable;
        if (loading) {
            return (
                <View style={[styles.editLoadingRoot, backgroundStyle]}>
                    <BrandedLoadingState fill size="full" variant="schedule"
                        accessibilityLabel="수정할 일정을 불러오고 있어요" title="일정을 불러오고 있어요" />
                </View>
            );
        }
        return (
            <View style={[styles.editErrorRoot, backgroundStyle, { paddingTop: topInset + 16 }]}>
                <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
                    {error ?? "일정을 찾을 수 없어요."}
                </Text>
                <View style={styles.errorActions}>
                    <Pressable accessibilityRole="button" onPress={requestClose}>
                        <Text style={[styles.errorActionText, { color: colors.textPrimary }]}>돌아가기</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={retry}>
                        <Text style={[styles.errorActionText, { color: colors.selectedDayBg }]}>다시 시도</Text>
                    </Pressable>
                </View>
            </View>
        );
    }
    const { colors, mode, state, initialScrollToEnd, id, title, setTitle, notes, setNotes, titleFocused, setTitleFocused, notesFocused, setNotesFocused, setCategoryId, categoryPickerOpen, categoryPickerClosing, originText, destinationText, travelMode, allDay, hasEndTime, notificationEnabled, setNotificationEnabled, alertMode, setAlertMode, notificationLeadMinutes, setNotificationLeadMinutes, notificationIntervalMinutes, setNotificationIntervalMinutes, detailLoading, mutationPending, categoryLoading, categoryError, calendarId, setCalendarId, calendars, calendarLoading, calendarError, setCalendarRetryKey, startDay, endDay, startTime, endTime, picker, displayPicker, router, insets, fieldAccent, formPlaceholderColor, developmentPreview, canDeleteSchedule, canChangeCalendar, editScrollRef, initialScrollAppliedRef, markFormDirty, setCategoryPickerExpanded, closeCategoryPicker, toggleCategoryPicker, categoryPickerMarginBottom, categoryChevronRotation, requestCloseEditScreen, categoryOptions, writableCalendars, category, routeInfo, routeReady, retryCategoryLoad, handleEndTimeEnabledChange, handleAllDayChange, togglePicker, heightAnim, outerOpacity, contentFade, openRoutePlanner, clearRoute, onDayPress, onTimeChange, save, remove, calendarTheme, isDisplayDate, isDisplayTime, calendarSelected } = screen;
    const page = { backgroundColor: colors.background };
    const group = [formGroup, styles.panel, { backgroundColor: mode === "dark" ? colors.surface : colors.surface2 }];
    const muted = mode === "dark" ? colors.textSecondary : "#565D69";
    const appointment = mergeDateTime(startDay, startTime);
    const travel = routeReady ? {
        routeInfo, savedAlarmEstimate: screen.savedAlarmEstimate,
        routePlannedArrivalAt: screen.routePlannedArrivalAt,
        travelMinutes: screen.displayedTravelMinutes,
        onArrivalLeadChange: screen.onArrivalLeadChange,
        arrivalDisabled: mutationPending,
    } : undefined;
    const departure = departureText(appointment, screen.arrivalLead, travel);
    const minutes = screen.displayedTravelMinutes;
    const modeLabel = getTravelModeLabel(travelMode);
    const transport = minutes && minutes > 0
        ? (travelMode === "CAR" ? "차로 " : modeLabel + " · ") + formatRouteDuration(minutes) : modeLabel;
    const calendarName = calendarId == null ? "개인 일정" : calendars.find(c => c.id === calendarId)?.title;
    // Reserve the label, color marker, menu affordance and gutters in each half.
    // Switch to full-width rows before the value can be truncated.
    const available = (width - 64) / 2;
    const stacked = width < 390 || fontScale > 1.05
        || 52 + (3 * 14 + (calendarName ?? "개인 일정").length * 15) * fontScale > available
        || 52 + (4 * 14 + (category?.title ?? "선택").length * 15) * fontScale > available;
    const toggleCategoriesInForm = () => {
        Keyboard.dismiss();
        setCalendarPickerOpen(false);
        toggleCategoryPicker();
        if (!largeText || categoryPickerOpen) return;
        categoryTriggerRef.current?.measureInWindow((_x, y, _width, triggerHeight) => {
            const roomForChoices = Math.min(250, Math.round(height * 0.33));
            const offset = y + triggerHeight + roomForChoices + insets.bottom - height;
            if (offset > 0) {
                editScrollRef.current?.scrollTo({ y: formOffsetRef.current + offset, animated: !reduceMotion });
            }
        });
    };
    return (
        <View
            testID="schedule-edit-root"
            style={[styles.editRoot, page]}
        >
        <View
            testID="schedule-edit-header"
            style={[
                styles.topHeader,
                page,
                {
                    paddingTop: insets.top + 6,
                },
            ]}
        >
            <View style={styles.pageContent}>
                <View testID="schedule-edit-navigation" style={styles.navigationHeader}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="일정 수정 닫기"
                        onPress={requestCloseEditScreen}
                        style={({ pressed }) => [
                            styles.navigationBackButton,
                            {
                                backgroundColor: pressed
                                    ? mode === "dark"
                                        ? "rgba(255,255,255,0.08)"
                                        : "rgba(15,23,42,0.05)"
                                    : "transparent",
                                opacity: pressed ? 0.58 : 1,
                            },
                        ]}
                    >
                        <Ionicons accessible={false} name="chevron-back-outline" size={22} color={colors.textPrimary} />
                    </Pressable>
                    <Text
                        accessibilityRole="header"
                        maxFontSizeMultiplier={largeText ? 2.25 : undefined}
                        numberOfLines={largeText ? 1 : undefined}
                        style={[styles.navigationTitle, largeText && styles.navigationTitleLarge, { color: colors.textPrimary }]}
                    >일정 수정</Text>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="일정 수정 저장"
                        accessibilityState={{
                            disabled: detailLoading || mutationPending || !title.trim() || !category,
                            busy: mutationPending,
                        }}
                        disabled={detailLoading || mutationPending || !title.trim() || !category}
                        onPress={save}
                        style={({ pressed }) => [
                            styles.navigationSaveButton,
                            largeText && styles.navigationSaveButtonLarge,
                            {
                                opacity: detailLoading || mutationPending || !title.trim() || !category
                                    ? 0.34
                                    : pressed
                                        ? 0.55
                                        : 1,
                            },
                        ]}
                    >
                        <Text maxFontSizeMultiplier={largeText ? 2.5 : undefined} style={[styles.navigationSaveText, largeText && styles.navigationSaveTextLarge, mode === "dark" && styles.navigationSaveTextDark]}>
                            {mutationPending ? "저장 중" : "저장"}
                        </Text>
                    </Pressable>
                </View>
            </View>
        </View>
        <ScrollView
            ref={editScrollRef}
            style={styles.editBody}
            contentContainerStyle={[
                styles.scrollContent,
                {
                    paddingBottom: Math.max(36, insets.bottom + 24),
                },
            ]}
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios" && !largeText}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onScroll={({ nativeEvent }) => { formOffsetRef.current = nativeEvent.contentOffset.y; }}
            scrollEventThrottle={16}
            onContentSizeChange={() => {
                if (initialScrollAppliedRef.current) return;
                if (!props.initialFocusMemo && !(developmentPreview && initialScrollToEnd)) return;
                initialScrollAppliedRef.current = true;
                requestAnimationFrame(() => {
                    editScrollRef.current?.scrollToEnd({ animated: false });
                    if (props.initialFocusMemo) memoInputRef.current?.focus();
                });
            }}
        >
            {/* Re-measure iOS text when Dynamic Type changes while this form is open. The draft lives above this view. */}
            <View key={fontScale} testID="schedule-edit-page" style={[styles.pageContent, styles.formPageContent]}>

            {categoryError ? (
                <CategoryLoadErrorBanner
                    retrying={categoryLoading}
                    onRetry={retryCategoryLoad}
                />
            ) : null}

            {categoryPickerOpen || categoryPickerClosing ? (
                <Pressable
                    testID="schedule-edit-category-dismiss-layer"
                    accessible={categoryPickerOpen}
                    accessibilityRole="button"
                    accessibilityLabel="카테고리 선택 닫기"
                    onPress={closeCategoryPicker}
                    style={styles.categoryDismissLayer}
                />
            ) : null}

            <View testID="schedule-edit-identity-group" style={[group, styles.categorySection]}>
                <View
                    testID="schedule-edit-title-field"
                    style={[
                        styles.titleInputWrap,
                        screen.venue != null && styles.titleWithVenue,
                        largeText && styles.titleInputWrapLarge,
                        titleFocused && styles.fieldFocused,
                        { borderColor: titleFocused ? fieldAccent : colors.border },
                    ]}
                >
                    <TextInput
                        key={mode}
                        autoFocus={titleFocused}
                        // iOS can drop these props when it replaces the native title field with a text view.
                        onLayout={titleFieldReady ? undefined : () => setMultilineTitleMounted(true)}
                        testID={titleFieldReady ? "schedule-edit-title-input" : undefined}
                        value={title}
                        onPressIn={() => { closeCategoryPicker(); setCalendarPickerOpen(false); }}
                        onFocus={() => setTitleFocused(true)}
                        onBlur={() => setTitleFocused(false)}
                        onChangeText={(value) => {
                            markFormDirty();
                            setTitle(value);
                        }}
                        accessibilityLabel={titleFieldReady ? "일정 제목" : undefined}
                        maxLength={120}
                        multiline
                        lineBreakStrategyIOS="hangul-word"
                        submitBehavior="blurAndSubmit"
                        placeholder="일정 제목"
                        placeholderTextColor={formPlaceholderColor}
                        style={[
                            styles.titleInput,
                            screen.venue != null && styles.titleTextWithVenue,
                            largeText && styles.titleInputLarge,
                            { color: colors.textPrimary },
                        ]}
                    />
                </View>
                {screen.venue != null && (
                    <View style={styles.venue}>
                        <Ionicons name="location-outline" size={17} color={muted} accessible={false} />
                        <TextInput key={mode} autoFocus={venueFocused}
                            onFocus={() => setVenueFocused(true)} onBlur={() => setVenueFocused(false)}
                            accessibilityLabel="일정 장소" placeholder="장소" placeholderTextColor={formPlaceholderColor}
                            value={screen.venue} maxLength={255} multiline submitBehavior="blurAndSubmit"
                            onPressIn={() => { closeCategoryPicker(); setCalendarPickerOpen(false); }}
                            onChangeText={value => { markFormDirty(); screen.setVenue(value); }}
                            style={[styles.venueText, venueFocused && styles.fieldFocused, { color: muted, borderColor: fieldAccent }]} />
                    </View>
                )}
                <View style={divider} />
                <ScheduleCalendarSelectBox
                    calendars={canChangeCalendar ? writableCalendars : calendars}
                    stacked={stacked}
                    categoryField={
                        <Pressable
                            ref={categoryTriggerRef}
                            accessibilityRole="button"
                            accessibilityLabel={`카테고리 선택, 현재 ${category?.title ?? "없음"}`}
                            disabled={!canChangeCalendar}
                            accessibilityState={{ expanded: categoryPickerOpen, disabled: !canChangeCalendar }}
                            onPress={toggleCategoriesInForm}
                            style={({ pressed }) => [
                                styles.categoryInlineChip,
                                stacked && styles.categoryInlineChipLarge,
                                {
                                    opacity: pressed ? 0.62 : 1,
                                },
                            ]}
                        >
                            <Text style={[styles.assignmentLabel, stacked && styles.stackedLabel, { color: muted }]}>카테고리</Text>
                            <View style={[styles.categoryInlineDot, { backgroundColor: category?.color ?? "#8E8E93" }]} />
                            <Text style={[styles.categoryInlineText, { color: colors.textPrimary }]}>
                                {category?.title ?? "선택"}
                            </Text>
                            {canChangeCalendar && <Animated.View
                                testID="schedule-edit-category-chevron"
                                style={[
                                    styles.categoryInlineChevron,
                                    { transform: [{ rotate: categoryChevronRotation }] },
                                ]}
                            >
                                <Ionicons
                                    accessible={false}
                                    name="chevron-down-outline"
                                    size={13}
                                    color={categoryPickerOpen ? fieldAccent : colors.textSecondary}
                                />
                            </Animated.View>}
                        </Pressable>
                    }
                    value={calendarId}
                    loading={calendarLoading}
                    error={calendarError}
                    locked={!canChangeCalendar}
                    expanded={calendarPickerOpen}
                    onExpandedChange={open => {
                        if (open) { Keyboard.dismiss(); closeCategoryPicker(); }
                        setCalendarPickerOpen(open);
                    }}
                    optionWidth={largeText ? Math.max(160, width - 64) : undefined}
                    onRetry={() => setCalendarRetryKey((value) => value + 1)}
                    onChange={(nextCalendarId) => {
                        if (!canChangeCalendar || nextCalendarId === calendarId) return;
                        markFormDirty();
                        closeCategoryPicker();
                        setCalendarId(nextCalendarId);
                        const nextCategories = getWritableScheduleCategories(state.categories).filter((candidate) => (
                            (candidate.calendarId ?? null) === nextCalendarId
                        ));
                        setCategoryId(nextCategories.length === 1 ? nextCategories[0].id : "");
                        if (nextCategories.length !== 1) setCategoryPickerExpanded(true);
                    }}
                    onManageCalendars={() => router.push("/schedule/calendars")}
                />

                <Animated.View
                    testID="schedule-edit-category-picker-slot"
                    style={{ marginBottom: categoryPickerMarginBottom }}
                >
                    <CategoryPickerRow
                        categories={categoryOptions}
                        value={category?.id ?? ""}
                        expanded={categoryPickerOpen}
                        hideTrigger
                        onExpandedChange={setCategoryPickerExpanded}
                        onChange={(nextCategoryId) => {
                            markFormDirty();
                            setCategoryId(nextCategoryId);
                            closeCategoryPicker();
                        }}
                        onManageCategories={() => openCategoryManagement(() => {
                            const selectedCalendar = calendars.find((candidate) => candidate.id === calendarId);
                            router.push(scheduleFormCategoryManagerRoute(calendarId, selectedCalendar?.title));
                        })}
                    />
                </Animated.View>

            </View>

            <View testID="schedule-edit-time-group" style={group}>
                <ScheduleDateTimeFields
                    variant="edit"
                    categoryId={category?.id}
                    largeText={largeText}
                    appointment={appointment}
                    endDay={endDay}
                    endTime={endTime}
                    allDay={allDay}
                    hasEndTime={hasEndTime}
                    picker={picker}
                    togglePicker={togglePicker}
                    handleAllDayChange={handleAllDayChange}
                    handleEndTimeEnabledChange={handleEndTimeEnabledChange}
                    travel={travel}
                    arrivalLead={screen.arrivalLead}
                />

                <ScheduleStartReminderRow scheduleId={id} visible={!screen.startReminderRoutePresent && !allDay} value={screen.startReminderLead}
                    onChange={screen.onStartReminderChange} disabled={mutationPending} />

                <Animated.View style={[styles.pickerContainer, {
                    maxHeight:    heightAnim,
                    opacity:      outerOpacity,
                    marginBottom: outerOpacity.interpolate({ inputRange: [0, 1], outputRange: [0, 14] }),
                }]}>
                    <Animated.View style={{ opacity: contentFade }}>
                        {isDisplayDate && (
                            <Calendar
                                key={`${mode}-${displayPicker}`}
                                testID="schedule-edit-date-picker"
                                current={calendarSelected}
                                renderHeader={month => (
                                    <Text accessibilityRole="header" style={[styles.pickerMonthTitle, { color: colors.textPrimary }]}>
                                        {month?.toString("yyyy년 M월")}
                                    </Text>
                                )}
                                onDayPress={onDayPress}
                                markedDates={{
                                    [calendarSelected]: {
                                        selected: true,
                                        selectedColor:     colors.selectedDayBg,
                                        selectedTextColor: colors.selectedDayText,
                                    },
                                }}
                                theme={{ ...calendarTheme, calendarBackground: "transparent" }}
                            />
                        )}
                        {isDisplayTime && (
                            <DateTimePicker
                                value={displayPicker === "startTime" ? appointment : endTime}
                                mode="time"
                                display={Platform.OS === "ios" ? "spinner" : "default"}
                                themeVariant={mode === "dark" ? "dark" : "light"}
                                is24Hour
                                onChange={onTimeChange}
                            />
                        )}
                    </Animated.View>
                </Animated.View>
            </View>

            <View testID="schedule-edit-travel-group" style={group}>
                <View ref={routeSectionRef} collapsable={false}>
                    {departure && (
                        <View testID="schedule-edit-departure" style={styles.departure}>
                            <View style={styles.departureLabels}>
                                <Text style={[styles.departureLabel, { color: muted }]}>예상 출발</Text>
                                <Text style={[styles.transport, { color: muted }]}>{transport}</Text>
                            </View>
                            <Text accessibilityLabel={`예상 출발 ${departure}`} accessibilityLiveRegion="polite"
                                style={[styles.departureTime, { color: colors.textPrimary }]}>{departure}</Text>
                        </View>
                    )}
                    <LocationInputRow
                        durationInTravelDetails={!!departure}
                        originValue={originText}
                        destinationValue={destinationText}
                        travelMode={travelMode}
                        travelMinutes={screen.displayedTravelMinutes ?? null}
                        routeInfo={routeInfo}
                        onPress={openRoutePlanner}
                        routeButtonRef={routeButtonRef}
                        highlightOpacity={routeHighlight}
                        variant="edit"
                        onClear={routeReady || routeInfo ? clearRoute : undefined}
                        wrapTitle={largeText}
                        footer={<ScheduleRouteDraftNotice change={screen.routeDraftChange} color={colors.textSecondary} />}
                    />
                </View>

                {routeReady && (
                    <NotificationSettingsCard
                        variant="flat"
                        inlinePermission
                        routeReady={routeReady}
                        enabled={notificationEnabled}
                        alertMode={alertMode}
                        scheduleId={id}
                        leadMinutes={notificationLeadMinutes}
                        intervalMinutes={notificationIntervalMinutes}
                        onEnabledChange={(value) => { markFormDirty(); setNotificationEnabled(value); }}
                        onAlertModeChange={(value) => { markFormDirty(); setAlertMode(value); }}
                        onLeadMinutesChange={(value) => { markFormDirty(); setNotificationLeadMinutes(value); }}
                        onIntervalMinutesChange={(value) => { markFormDirty(); setNotificationIntervalMinutes(value); }}
                    />
                )}
            </View>

            <View testID="schedule-edit-memo-group" style={[group, styles.memoGroup]}>
                <Text style={[styles.label, { color: muted }]}>메모</Text>
                <TextInput
                    // iOS keeps the previous attributed text color on a multiline input across theme changes.
                    key={mode}
                    autoFocus={notesFocused}
                    ref={memoInputRef}
                    value={notes}
                    onFocus={() => setNotesFocused(true)}
                    onBlur={() => setNotesFocused(false)}
                    onChangeText={(value) => {
                        markFormDirty();
                        setNotes(value);
                    }}
                    accessibilityLabel="일정 메모"
                    multiline
                    maxLength={2000}
                    placeholder="메모 추가"
                    placeholderTextColor={formPlaceholderColor}
                    style={[
                        styles.input,
                        styles.notesInput,
                        notesFocused && styles.fieldFocused,
                        {
                            borderColor: notesFocused ? fieldAccent : colors.border,
                            color: colors.textPrimary,
                        },
                    ]}
                />
            </View>

            {canDeleteSchedule ? (
                <Pressable
                    testID="schedule-edit-delete-action"
                    accessibilityRole="button"
                    accessibilityLabel="일정 삭제"
                    accessibilityState={{ disabled: detailLoading || mutationPending, busy: mutationPending }}
                    disabled={detailLoading || mutationPending}
                    onPress={remove}
                    style={({ pressed }) => [
                        styles.deleteAction,
                        { opacity: detailLoading || mutationPending ? 0.4 : pressed ? 0.55 : 1 },
                    ]}
                >
                    <Ionicons accessible={false} name="trash-outline" size={17} color="#D9393E" />
                    <Text style={styles.deleteActionText}>일정 삭제</Text>
                </Pressable>
            ) : null}
            </View>
        </ScrollView>
        </View>
    );
}
