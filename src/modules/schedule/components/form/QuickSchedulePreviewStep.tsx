import { actionFill } from "../../../theme/actions";
import { hasStartReminderRoute } from "../../startReminder/eligibility";
import ScheduleStartReminderRow from "./ScheduleStartReminderRow";
import { Ionicons } from "@expo/vector-icons";
import React, { type Dispatch, type SetStateAction, useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Reanimated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { useSystemReduceMotion } from "../../../performance/useSystemReduceMotion";

import type { ScheduleCategory } from "../../types";
import {
  confirmQuickScheduleGlobalReview,
  displayQuickSchedulePlaceName,
  getQuickScheduleBlockingReviewField,
  isQuickScheduleRouteReady as canUseRouteNotification,
  isQuickScheduleTimeAbsent,
  type QuickSchedulePreviewDraft as PreviewDraft,
  type QuickSchedulePreviewField as PreviewField,
} from "../../quickScheduleDraft";
import { getTravelModeLabel } from "../../travelMode";
import { savedArrivalLead } from "../../arrivalLead";
import { changeScheduleArrivalLead } from "../../scheduleRouteTiming";
import { getRouteInfoFromRoute } from "../../routeInfo";
import { useScheduleFormGroup } from "./ScheduleFormGroup";
import ScheduleTimeEditor from "./ScheduleTimeEditor";
import { arrivalCaption } from "./useDraftArrivalLead";
import CategoryPickerRow from "./CategorySelectBox";
import ScheduleCalendarSelectBox, { ScheduleCategoryField, stackScheduleFields } from "./ScheduleCalendarSelectBox";
import type { ScheduleCalendar } from "../../../../api/scheduleCalendars";
import { ScheduleRouteDraftNotice, type ScheduleRouteDraftChange } from "./ScheduleRouteDraftNotice";
import { createQuickScheduleModalStyles } from "./QuickScheduleModal.styles";
import {
  BLUE,
  dateFromDraftTime,
  EXPANDED_CARD_RADIUS,
  FIELD_LABEL,
  QUICK_ANALYSIS_MOTION,
} from "./quickScheduleModalModel";

type PreviewColors = {
  textDisabled: string;
  textPrimary: string;
  textSecondary: string;
};

type QuickSchedulePreviewStepProps = {
  arrivalLead: number;
  animateDestinationNotice: boolean;
  colors: PreviewColors;
  getPreviewValue: (draft: PreviewDraft, field: PreviewField, compact?: boolean) => string;
  initialScrollY: number;
  returnFocusField: PreviewField | null;
  onEditSource: () => void;
  onOpenEditField: (field: PreviewField, end?: boolean) => void;
  onOpenRoutePlanner: () => void;
  onSave: () => void;
  onScrollPositionChange: (y: number, atEnd: boolean) => void;
  onToggleSource: () => void;
  previewCategoryChevronRotation: Animated.AnimatedInterpolation<string>;
  previewCategoryPickerMarginBottom: Animated.AnimatedInterpolation<number>;
  previewCategoryPickerOpen: boolean;
  previewCategoryPickerPaddingTop: Animated.AnimatedInterpolation<number>;
  previewDividerColor: string;
  previewDraft: PreviewDraft;
  destinationChanged?: { hadAlert: boolean };
  routeDraftChange?: ScheduleRouteDraftChange;
  previewSourceExpanded: boolean;
  previewSourceText: string;
  restoreEndAfterSaveError: boolean;
  saveFailed: boolean;
  selectedCategory?: ScheduleCategory;
  onTimeGroupLayout: (height: number) => void;
  selectingField: boolean;
  setSelectingField: (open: boolean) => void;
  selectedCategoryId: string;
  setPreviewCategoryPickerOpen: Dispatch<SetStateAction<boolean>>;
  setPreviewDraft: Dispatch<SetStateAction<PreviewDraft | null>>;
  setSelectedCategoryId: Dispatch<SetStateAction<string>>;
  submitting: boolean;
  warningBackground: string;
  warningTextColor: string;
  calendars?: ScheduleCalendar[];
  calendarId?: number | null;
  onCalendarChange?: (id: number | null) => void;
  writableCategories: ScheduleCategory[];
};

const previewDetailEntry = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const SOURCE_PREVIEW_REVEAL_HEIGHT = 96;
const LARGE_TEXT_SOURCE_PREVIEW_REVEAL_HEIGHT = 58;
const SAVE_ERROR_MESSAGE = "일정을 저장하지 못했어요.";

/** 분석된 일정의 핵심 필드, 카테고리와 저장 전 검토 상태를 한 화면에 표시한다. */
export function QuickSchedulePreviewStep({
  arrivalLead,
  animateDestinationNotice,
  colors,
  getPreviewValue,
  initialScrollY,
  returnFocusField,
  onEditSource,
  onOpenEditField,
  onOpenRoutePlanner,
  onSave,
  onScrollPositionChange,
  onToggleSource,
  previewCategoryChevronRotation,
  previewCategoryPickerMarginBottom,
  previewCategoryPickerOpen,
  previewCategoryPickerPaddingTop,
  previewDividerColor,
  previewDraft,
  destinationChanged,
  routeDraftChange,
  previewSourceExpanded,
  previewSourceText,
  restoreEndAfterSaveError,
  saveFailed,
  selectedCategory,
  onTimeGroupLayout,
  selectingField,
  setSelectingField,
  selectedCategoryId,
  setPreviewCategoryPickerOpen,
  setPreviewDraft,
  setSelectedCategoryId,
  submitting,
  warningBackground,
  warningTextColor,
  writableCategories,
  calendars,
  calendarId,
  onCalendarChange,
}: QuickSchedulePreviewStepProps) {
  const [calendarOpen, setCalendarOpen] = React.useState(false);
  const appointment = dateFromDraftTime(previewDraft.date, previewDraft.time);
  const timeMissing = isQuickScheduleTimeAbsent(previewDraft);
  const caption = timeMissing ? undefined : arrivalCaption(appointment, arrivalLead);
  const hasRoute = !timeMissing && canUseRouteNotification(previewDraft);
  const routeInfo = hasRoute ? getRouteInfoFromRoute(previewDraft.route, previewDraft) : undefined;
  const { group, divider, muted, accent } = useScheduleFormGroup();
  const initialContentOffset = useRef({ x: 0, y: initialScrollY }).current;
  const animateSourceReveal = useRef(false);
  const previewScroll = useRef<ScrollView>(null);
  const previewViewportHeight = useRef(0);
  const previewContentHeight = useRef(0);
  const pendingEndRestore = useRef(restoreEndAfterSaveError);
  const previewScrollOffset = useRef(initialScrollY);
  const sourceToggleHeight = useRef(44);
  const focusField = useRef(returnFocusField).current;
  const focusTarget = useRef<View>(null);
  const editHeading = useRef<Text>(null);
  const editButton = useRef<View>(null);
  const editModeChanged = useRef(false);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const largeText = fontScale > 1.35;
  const reduceMotion = useSystemReduceMotion();
  useEffect(() => {
    if (!focusField || largeText) return;
    const timer = setTimeout(() => {
      if (focusTarget.current) AccessibilityInfo.sendAccessibilityEvent?.(focusTarget.current, "focus");
    }, reduceMotion ? 0 : QUICK_ANALYSIS_MOTION.previewFadeMs);
    return () => clearTimeout(timer);
  }, [focusField, largeText, reduceMotion]);
  const blockingReviewField = getQuickScheduleBlockingReviewField(previewDraft);
  const fieldChevron = selectingField
    ? <Ionicons accessible={false} name="chevron-forward-outline" size={14} color={colors.textSecondary} />
    : null;

  useEffect(() => {
    if (!editModeChanged.current) return;
    const frame = requestAnimationFrame(() => {
      const target = selectingField ? editHeading.current : editButton.current;
      if (target) AccessibilityInfo.sendAccessibilityEvent?.(target, "focus");
    });
    return () => cancelAnimationFrame(frame);
  }, [selectingField]);

  const changeFieldSelection = (open: boolean) => {
    editModeChanged.current = true;
    setSelectingField(open);
    if (open) previewScroll.current?.scrollTo({ y: 0, animated: false });
  };

  /** 전체 검토 확인을 초안에 기록해 다음 저장 시 경고가 다시 막지 않도록 한다. */
  const confirmGlobalReview = () => {
    setPreviewDraft(current =>
      current ? confirmQuickScheduleGlobalReview(current) : current,
    );
  };

  const getPreviewBadge = (field: PreviewField) => {
    const badge = previewDraft.badges[field];
    return field === "notification" && badge === "알림 미설정" ? undefined : badge;
  };

  /** 보조기기가 읽을 필드 값과 검토 배지를 하나의 문장으로 결합한다. */
  const getPreviewAccessibilityValue = (field: PreviewField) =>
    [getPreviewValue(previewDraft, field), field === "time" && caption, getPreviewBadge(field)]
      .filter(Boolean)
      .join(", ");

  /** 지정 필드에 검토 배지가 있으면 경고 색상의 작은 라벨을 반환한다. */
  const renderPreviewBadge = (field: PreviewField) => {
    const badge = getPreviewBadge(field);
    if (!badge) return null;
    return (
      <View style={[styles.warningBadge, { backgroundColor: warningBackground }]}>
        <Text style={[styles.warningBadgeText, { color: warningTextColor }]}>{badge}</Text>
      </View>
    );
  };

  const primaryActionLabel = blockingReviewField
    ? blockingReviewField === "review"
      ? "확인했어요"
      : `${FIELD_LABEL[blockingReviewField]} 확인하기`
    : saveFailed ? "다시 저장" : "일정 저장";

  useEffect(() => {
    if (saveFailed) AccessibilityInfo.announceForAccessibility(SAVE_ERROR_MESSAGE);
  }, [saveFailed]);

  const restorePreviewEnd = () => {
    if (!pendingEndRestore.current || !previewViewportHeight.current || !previewContentHeight.current) return;
    pendingEndRestore.current = false;
    previewScroll.current?.scrollToEnd({ animated: false });
  };

  const endAt = previewDraft.hasExplicitEndTime
    ? new Date(appointment.getTime() + previewDraft.durationMinutes * 60_000) : undefined;
  const origin = hasRoute ? displayQuickSchedulePlaceName(previewDraft.origin) : "";
  const hasPlace = !!previewDraft.location?.trim() && previewDraft.location !== "장소 미정";
  const place = hasPlace ? getPreviewValue(previewDraft, "location") : "장소 추가";
  const showRouteAction = !hasRoute && !destinationChanged && !timeMissing && hasPlace;
  const requestedAlert = previewDraft.notificationLeadMinutes !== undefined || previewDraft.parsed?.notificationEnabled === true;
  const updateLead = (minutes?: number) => {
    setPreviewDraft(current => {
      if (!current) return current;
      const start = dateFromDraftTime(current.date, current.time);
      return { ...current, ...changeScheduleArrivalLead(current.route, minutes, start, current.travelMinutes) };
    });
  };

  const showCalendar = calendars && onCalendarChange && (calendars.length > 0 || calendarId != null);
  const calendarTitle = calendarId == null ? (selectedCategory?.shared ? "공유받은 카테고리" : "개인 일정")
    : calendars?.find(calendar => calendar.id === calendarId)?.title;
  const stacked = !showCalendar || stackScheduleFields(windowWidth, fontScale, calendarTitle, selectedCategory?.title);
  const categoryField = (
    <ScheduleCategoryField
      prefix="quick-schedule-preview"
      title={selectedCategory?.title}
      color={selectedCategory?.color}
      stacked={stacked}
      expanded={previewCategoryPickerOpen}
      disabled={submitting || writableCategories.length === 0}
      rotation={previewCategoryChevronRotation}
      onPress={() => { setCalendarOpen(false); setPreviewCategoryPickerOpen(current => !current); }}
    />
  );

  return (
    <View style={styles.previewStep}>
      <ScrollView
        ref={previewScroll}
        testID="quick-preview-scroll"
        style={styles.previewScroll}
        contentContainerStyle={styles.previewScrollContent}
        contentOffset={initialContentOffset}
        onLayout={({ nativeEvent }) => {
          previewViewportHeight.current = nativeEvent.layout.height;
          restorePreviewEnd();
        }}
        onContentSizeChange={(_width, height) => {
          previewContentHeight.current = height;
          restorePreviewEnd();
        }}
        onScroll={({ nativeEvent }) => {
          previewScrollOffset.current = Math.max(0, nativeEvent.contentOffset.y);
          const remaining = nativeEvent.contentSize?.height - nativeEvent.layoutMeasurement?.height - previewScrollOffset.current;
          onScrollPositionChange(previewScrollOffset.current, Number.isFinite(remaining) && remaining <= 16);
        }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {selectingField && (
          <View style={styles.previewEditHeader}>
            <Text ref={editHeading} accessibilityRole="header" style={[styles.previewEditHeading, { color: colors.textPrimary }]}>
              수정할 항목
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="항목 수정 닫기"
              onPress={() => changeFieldSelection(false)}
              style={({ pressed }) => [styles.previewEditDone, pressed && styles.previewEditPressed]}
            >
              <Text style={[styles.secondaryButtonText, { color: colors.textSecondary }]}>닫기</Text>
            </Pressable>
          </View>
        )}
        <View testID="quick-schedule-preview-basic-group" style={[group, styles.previewTitleRow]}>
          {getPreviewBadge("title") && (
            <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.previewTitleMetaRow}>
              {renderPreviewBadge("title")}
            </View>
          )}
          <View testID="quick-schedule-preview-title-category-line" style={[styles.previewTitleControlRow, largeText && styles.previewTitleControlRowLarge]}>
            <Pressable
              ref={focusField === "title" ? focusTarget : undefined}
              onPress={() => onOpenEditField("title")}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="제목 수정"
              accessibilityValue={{ text: getPreviewAccessibilityValue("title") }}
              accessibilityState={{ disabled: submitting }}
              style={({ pressed }) => [styles.previewTitleAction, largeText && styles.previewTitleActionLarge, { opacity: pressed ? 0.82 : submitting ? 0.42 : 1 }]}
            >
              <View style={styles.previewTitleValueRow}>
                <Text numberOfLines={largeText ? undefined : 2} lineBreakStrategyIOS="hangul-word" style={[styles.previewTitleValue, largeText && styles.previewTitleValueLarge, { color: colors.textPrimary }]}>{getPreviewValue(previewDraft, "title")}</Text>
                {fieldChevron}
              </View>
            </Pressable>
          </View>
          <View style={divider} />
          {showCalendar ? (
            <View pointerEvents={submitting ? "none" : "auto"}>
              <ScheduleCalendarSelectBox
                stacked={stacked}
                categoryField={categoryField}
                calendars={calendars}
                value={calendarId ?? null}
                directShare={calendarId == null && selectedCategory?.shared}
                expanded={calendarOpen}
                onExpandedChange={open => {
                  if (open) setPreviewCategoryPickerOpen(false);
                  setCalendarOpen(open);
                }}
                onChange={onCalendarChange}
              />
              {!selectedCategory && <Text style={[styles.previewCategoryInlineText, { color: warningTextColor }]}>
                저장할 카테고리가 없어요. 다른 캘린더를 선택해 주세요.
              </Text>}
            </View>
          ) : categoryField}
          <Animated.View testID="quick-schedule-preview-category-picker-slot" style={{ marginBottom: previewCategoryPickerMarginBottom, paddingTop: previewCategoryPickerPaddingTop }}>
            <CategoryPickerRow
              categories={writableCategories}
              value={selectedCategoryId}
              expanded={previewCategoryPickerOpen}
              hideTrigger
              onExpandedChange={setPreviewCategoryPickerOpen}
              onChange={nextCategoryId => {
                setSelectedCategoryId(nextCategoryId);
                setPreviewCategoryPickerOpen(false);
              }}
            />
          </Animated.View>
        </View>

        <View
          testID="quick-schedule-preview-time-group"
          style={group}
          onLayout={({ nativeEvent }) => onTimeGroupLayout(Math.ceil(nativeEvent.layout.height))}
        >
          <ScheduleTimeEditor
            testID="quick-schedule-preview-date-time"
            appointment={appointment}
            endAt={endAt}
            categoryId={selectedCategory?.id}
            arrivalLead={arrivalLead}
            disabled={submitting}
            expandedInitially={!!getPreviewBadge("date") || !!getPreviewBadge("time") || focusField === "date" || focusField === "time"}
            dateBadge={renderPreviewBadge("date")}
            timeBadge={renderPreviewBadge("time")}
            timeMissing={timeMissing}
            dateRef={focusField === "date" ? focusTarget : undefined}
            timeRef={focusField === "time" ? focusTarget : undefined}
            dateAccessibilityLabel="날짜 수정"
            timeAccessibilityLabel="시간 수정"
            dateAccessibilityValue={getPreviewAccessibilityValue("date")}
            timeAccessibilityValue={getPreviewAccessibilityValue("time")}
            onPick={field => onOpenEditField(
              field === "startDate" || field === "endDate" ? "date" : "time",
              field === "endDate" || field === "endTime",
            )}
            travel={hasRoute ? {
              routeInfo,
              routePlannedArrivalAt: previewDraft.routeTimingPreviousArrivalAt,
              travelMinutes: previewDraft.travelMinutes,
              arrivalDisabled: submitting,
              arrivalLeadOverridden: savedArrivalLead(previewDraft.route) !== undefined,
              onArrivalLeadChange: updateLead,
              onArrivalLeadReset: () => updateLead(),
            } : undefined}
          />
          <ScheduleStartReminderRow visible={!canUseRouteNotification(previewDraft) && !hasStartReminderRoute(previewDraft)} disabled={submitting || timeMissing}
            value={previewDraft.startReminderLead ?? null}
            onChange={lead => setPreviewDraft(current => current ? { ...current, startReminderLead: lead } : current)} />
        </View>

        <View testID="quick-schedule-preview-place-group" style={group}>
          <Pressable
            ref={focusField === "location" || (focusField === "notification" && !hasRoute && !showRouteAction && !destinationChanged) ? focusTarget : undefined}
            onPress={() => onOpenEditField("location")}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="장소 수정"
            accessibilityHint={hasRoute ? "도착지와 이동 경로를 수정해요." : "선택 항목이에요. 장소 없이도 일정을 저장할 수 있어요."}
            accessibilityValue={{ text: getPreviewAccessibilityValue("location") }}
            accessibilityState={{ disabled: submitting }}
            style={({ pressed }) => [styles.previewInfoRow, { opacity: pressed ? 0.82 : submitting ? 0.42 : 1 }]}
          >
            <Ionicons accessible={false} name={hasRoute ? "navigate-outline" : "location-outline"} size={16} color={accent} />
            <View style={styles.previewInfoCopy}>
              <View style={styles.previewInfoValueRow}>
                <Text numberOfLines={largeText ? undefined : 2} lineBreakStrategyIOS="hangul-word" style={[styles.previewInfoValue, { color: colors.textPrimary }]}>
                  {origin ? `${origin} → ${place}` : place}
                </Text>
                {renderPreviewBadge("location")}
              </View>
              {hasRoute && <Text style={[styles.previewRouteMode, { color: muted }]}>{getTravelModeLabel(previewDraft.travelMode)}</Text>}
            </View>
            {fieldChevron}
          </Pressable>
          {destinationChanged && (
            <Reanimated.View entering={animateDestinationNotice ? previewDetailEntry : undefined} style={styles.previewRouteReset}>
              <Text accessibilityLiveRegion="polite" lineBreakStrategyIOS="hangul-word" style={[styles.previewRouteResetText, { color: colors.textSecondary }]}>
                {destinationChanged.hadAlert
                  ? "장소가 바뀌어 이전 경로와 출발 알림을 해제했어요."
                  : "변경한 장소로 출발 알림을 설정해 주세요."}
              </Text>
              <Pressable
                accessibilityRole="button"
                ref={focusField === "notification" ? focusTarget : undefined}
                accessibilityLabel="이동 정보 설정"
                disabled={submitting}
                onPress={onOpenRoutePlanner}
                style={({ pressed }) => [styles.previewRouteResetAction, { opacity: pressed ? 0.65 : 1 }]}
              >
                <Text style={[styles.previewRouteResetActionText, { color: colors.textPrimary }]}>이동 정보 설정</Text>
                <Ionicons accessible={false} name="chevron-forward-outline" size={15} color={colors.textSecondary} />
              </Pressable>
            </Reanimated.View>
          )}
          {hasRoute && (
            <ScheduleRouteDraftNotice change={routeDraftChange} color={colors.textSecondary} />
          )}
          {showRouteAction && <>
            <View style={divider} />
            <Pressable
              ref={focusField === "notification" ? focusTarget : undefined}
              accessibilityRole="button"
              accessibilityLabel="경로 설정"
              accessibilityHint="출발지와 도착지를 선택한 뒤 출발 알림을 설정할 수 있어요."
              disabled={submitting}
              onPress={onOpenRoutePlanner}
              style={({ pressed }) => [styles.previewOptionalItem, { opacity: pressed ? 0.65 : submitting ? 0.42 : 1 }]}
            >
              <Text style={[styles.optionalLabel, { color: accent }]}>경로 설정</Text>
              {requestedAlert && <Text style={[styles.previewOptionalValue, { color: muted }]}>출발 알림에 필요해요</Text>}
              <Ionicons accessible={false} name="chevron-forward-outline" size={16} color={muted} />
            </Pressable>
          </>}
          {hasRoute && <>
            <View style={divider} />
            <Pressable
              ref={focusField === "notification" ? focusTarget : undefined}
              onPress={() => onOpenEditField("notification")}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="알림 수정"
              accessibilityValue={{ text: getPreviewAccessibilityValue("notification") }}
              accessibilityState={{ disabled: submitting }}
              style={({ pressed }) => [styles.previewOptionalItem, largeText && styles.optionalStack, { opacity: pressed ? 0.82 : submitting ? 0.42 : 1 }]}
            >
              <Text style={[styles.optionalLabel, { color: colors.textPrimary }]}>출발 알림</Text>
              <View style={styles.previewOptionalValueRow}>
                <Text numberOfLines={largeText ? undefined : 1} style={[styles.previewOptionalValue, { color: muted }]}>
                  {getPreviewValue(previewDraft, "notification")}
                </Text>
                {renderPreviewBadge("notification")}
                {fieldChevron}
              </View>
            </Pressable>
          </>}
        </View>
        <View testID="quick-schedule-preview-memo-group" style={group}>
          <Pressable
            ref={focusField === "memo" ? focusTarget : undefined}
            onPress={() => onOpenEditField("memo")}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="메모 수정"
            accessibilityValue={{ text: getPreviewAccessibilityValue("memo") }}
            accessibilityState={{ disabled: submitting }}
            style={({ pressed }) => [styles.previewMemo, { opacity: pressed ? 0.82 : submitting ? 0.42 : 1 }]}
          >
            <View style={styles.previewMemoHeading}>
              <Text style={[styles.previewMemoLabel, { color: muted }]}>메모</Text>
              {renderPreviewBadge("memo")}
              {fieldChevron}
            </View>
            <Text numberOfLines={largeText ? undefined : 2} lineBreakStrategyIOS="hangul-word"
              style={[styles.previewMemoValue, { color: previewDraft.memo === "메모 없음" ? muted : colors.textPrimary }]}>
              {previewDraft.memo === "메모 없음" ? "메모 추가" : getPreviewValue(previewDraft, "memo")}
            </Text>
          </Pressable>
        </View>
        {!!previewSourceText.trim() && (
          <View
            testID="quick-schedule-preview-source-section"
            style={styles.previewSourceSection}
            onLayout={({ nativeEvent }) => {
              if (!previewSourceExpanded || !animateSourceReveal.current || previewViewportHeight.current <= 0) return;
              animateSourceReveal.current = false;
              const { y, height } = nativeEvent.layout;
              const revealHeight = largeText ? LARGE_TEXT_SOURCE_PREVIEW_REVEAL_HEIGHT : SOURCE_PREVIEW_REVEAL_HEIGHT;
              const firstLinesBottom = y + Math.min(height, sourceToggleHeight.current + revealHeight);
              const target = firstLinesBottom + 4 - previewViewportHeight.current;
              if (target > previewScrollOffset.current) {
                previewScroll.current?.scrollTo({ y: target, animated: !reduceMotion });
              }
            }}
          >
            <Pressable
              onLayout={({ nativeEvent }) => { sourceToggleHeight.current = nativeEvent.layout.height; }}
              testID="quick-schedule-preview-source-summary"
              onPress={() => {
                animateSourceReveal.current = !previewSourceExpanded;
                onToggleSource();
              }}
              accessibilityRole="button"
              accessibilityLabel="입력한 내용"
              accessibilityState={{ expanded: previewSourceExpanded }}
              style={({ pressed }) => [styles.previewSourceToggle, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.previewSourceLabel, { color: colors.textSecondary }]}>입력한 내용</Text>
              <Ionicons
                accessible={false}
                name={previewSourceExpanded ? "chevron-up-outline" : "chevron-down-outline"}
                size={16}
                color={colors.textSecondary}
              />
            </Pressable>
            {previewSourceExpanded && (
              <Reanimated.View entering={animateSourceReveal.current ? previewDetailEntry : undefined} style={[group, styles.previewSourceBody]}>
                <Text
                  testID="quick-schedule-preview-source-text"
                  lineBreakStrategyIOS="hangul-word"
                  style={[styles.previewSourceValue, { color: colors.textSecondary }]}
                >
                  {previewSourceText}
                </Text>
              </Reanimated.View>
            )}
          </View>
        )}
      </ScrollView>
      {saveFailed && (
        <Text
          testID="quick-schedule-save-error"
          accessibilityLiveRegion="polite"
          style={[styles.previewSaveError, { backgroundColor: warningBackground, color: warningTextColor }]}
        >
          {SAVE_ERROR_MESSAGE}
        </Text>
      )}
      <View testID="quick-schedule-preview-actions" style={[styles.previewButtons, !largeText && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: previewDividerColor }, largeText && styles.previewButtonsLarge]}>
        <Pressable
          ref={editButton}
          testID="quick-schedule-preview-edit-button"
          onPress={selectingField ? onEditSource : () => changeFieldSelection(true)}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel={selectingField ? "입력 내용 수정" : "일정 수정"}
          accessibilityState={{ disabled: submitting }}
          style={({ pressed }) => [styles.secondaryButton, styles.previewEditAction, largeText && styles.previewButtonLarge, { backgroundColor: "transparent", borderColor: largeText ? previewDividerColor : "transparent", opacity: pressed ? 0.72 : submitting ? 0.42 : 1 }]}
        >
          {!selectingField && <Ionicons accessible={false} name="pencil-outline" size={16} color={colors.textSecondary} />}
          <Text maxFontSizeMultiplier={largeText ? 2.35 : undefined} style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>{selectingField ? "입력 수정" : "일정 수정"}</Text>
        </Pressable>
        <Pressable
          testID="quick-schedule-preview-primary-button"
          onPress={blockingReviewField === "review" ? confirmGlobalReview : blockingReviewField ? () => onOpenEditField(blockingReviewField) : onSave}
          accessibilityRole="button"
          accessibilityLabel={primaryActionLabel}
          accessibilityState={{ disabled: submitting, busy: submitting }}
          disabled={submitting}
          style={({ pressed }) => [styles.primaryButton, largeText && styles.previewButtonLarge, actionFill(pressed)]}
        >
          <Text maxFontSizeMultiplier={largeText ? 2.35 : undefined} style={styles.primaryButtonText}>{primaryActionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = createQuickScheduleModalStyles({
  BLUE,
  EXPANDED_CARD_RADIUS,
});
