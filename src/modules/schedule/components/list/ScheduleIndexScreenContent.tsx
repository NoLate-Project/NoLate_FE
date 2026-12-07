import { useScheduleSaveAdvertising } from "../../../advertising/useScheduleSaveAdvertising";
import { createScheduleIndexStyles } from '../../../../routeSupport/schedule/index.styles';
import React from 'react';
import { Animated, StatusBar, type Text, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import CalendarWrapper from '../calendar/CalendarWrapper';
import CalendarYearOverviewModal from '../calendar/CalendarYearOverviewModal';
import { CalendarYearDateHandoff, CalendarYearDateTargets, type CalendarDatePoint } from '../calendar/CalendarYearDateHandoff';
import { getYearMonthSelection } from '../../calendarNavigation';
import CalendarScopeSheet from '../calendar/CalendarScopeSheet';
import ScheduleRouteFocusBoundary from '../ScheduleRouteFocusBoundary';
import { CALENDAR_DAY_HEIGHTS, MONTH_AGENDA_FIRST_ROW_HEIGHT, MONTH_AGENDA_GRID_GAP, MONTH_AGENDA_SHEET_HEADER_HEIGHT, supportsMonthAgendaSheet, type CalendarViewModePreference } from '../calendar/viewMode';
import { CALENDAR_HEADER_SPACING } from '../calendar/scheduleCalendarModel';
import GlobalFloatingActionBar from '../shared/GlobalFloatingActionBar';
import { getFloatingActionBarClearance } from '../shared/floatingActionBarLayout';
import ShareInvitationSheet from '../share/ShareInvitationSheet';
import ScheduleNewModal from '../form/ScheduleAddModal';
import QuickScheduleModal from '../form/QuickScheduleModal';
import { recordQuickScheduleReliabilityFeedbackDurably } from '../../quickScheduleReliabilityFeedbackQueue';
import { getScheduleAccessibilityVisibility } from '../../accessibilityVisibility';
import {
  DAY_MINUTES,
  DAY_TIMELINE_END_PADDING,
  DAY_TIMELINE_HOUR_HEIGHT,
} from '../../dayTimelineLayout';
import { ADD_MENU_SOURCE } from '../../addHandoffMotion';
import { CALENDAR_PRIMARY_PILL_LAYOUT } from '../../calendarMotion';
import { DayDisplay } from '../calendar/ScheduleDayDisplay';
import { StartupCalendarReadyContext } from '../../../performance/StartupCalendarReadyContext';

function getCalendarErrorMessage(message?: string | null) {
  if (!message) return null;

  if (/403|forbidden|status code/i.test(message)) {
    return '일정을 불러오지 못했습니다';
  }

  if (/network|timeout/i.test(message)) {
    return '네트워크 상태를 확인한 뒤 다시 시도해 주세요';
  }

  return message;
}

function sanitizeCalendarTransitionError(error?: string | null) {
  return getCalendarErrorMessage(error) ?? null;
}

const CALENDAR_CONTEXT_HEIGHT = 0;

const STICKY_MONTH_HEADER_HEIGHT = 50;

const STICKY_WEEKDAY_HEADER_HEIGHT = 18;

const STICKY_CALENDAR_HEADER_HEIGHT =
  STICKY_MONTH_HEADER_HEIGHT + STICKY_WEEKDAY_HEADER_HEIGHT;

const LIQUID_TOOLBAR_BUTTON_SIZE = 44;

const LIQUID_TOOLBAR_SEARCH_HEIGHT = 52;

const LIQUID_TOOLBAR_SLOT_WIDTH = 50;

const LIQUID_TOOLBAR_ACTIONS_WIDTH = LIQUID_TOOLBAR_SLOT_WIDTH * 3;

const LIQUID_TOOLBAR_ADD_DROPDOWN_HEIGHT = ADD_MENU_SOURCE.nativeHeight;

const LIQUID_TOOLBAR_CONTROL_CANVAS_HEIGHT = 260;

const LIQUID_YEAR_PILL_WIDTH = CALENDAR_PRIMARY_PILL_LAYOUT.monthMinWidth;

const LIQUID_TOOLBAR_TOP_OFFSET = 4;

const DAY_WEEK_STRIP_TOP_OFFSET =
  LIQUID_TOOLBAR_BUTTON_SIZE + LIQUID_TOOLBAR_TOP_OFFSET + 2;

const DAY_WEEK_STRIP_HEIGHT = 71;

const DAY_WEEK_STRIP_HORIZONTAL_PADDING = 0;

const DAY_TIMELINE_GUTTER = 54;

const MemoizedDayDisplay = React.memo(DayDisplay);

const MemoizedQuickScheduleModal = React.memo(
  QuickScheduleModal,
  (previous, next) =>
    Boolean(
      previous.prewarm && next.prewarm && !previous.visible && !next.visible,
    ),
);

const MemoizedScheduleNewModal = React.memo(
  ScheduleNewModal,
  (previous, next) =>
    Boolean(
      previous.prewarm && next.prewarm && !previous.visible && !next.visible,
    ),
);

const styles = createScheduleIndexStyles({
  CALENDAR_CONTEXT_HEIGHT,
  DAY_MINUTES,
  DAY_TIMELINE_END_PADDING,
  DAY_TIMELINE_GUTTER,
  DAY_TIMELINE_HOUR_HEIGHT,
  DAY_WEEK_STRIP_HEIGHT,
  DAY_WEEK_STRIP_HORIZONTAL_PADDING,
  LIQUID_TOOLBAR_ACTIONS_WIDTH,
  LIQUID_TOOLBAR_BUTTON_SIZE,
  LIQUID_TOOLBAR_CONTROL_CANVAS_HEIGHT,
  LIQUID_TOOLBAR_SEARCH_HEIGHT,
  LIQUID_TOOLBAR_SLOT_WIDTH,
  LIQUID_YEAR_PILL_WIDTH,
  STICKY_CALENDAR_HEADER_HEIGHT,
  STICKY_MONTH_HEADER_HEIGHT,
  STICKY_WEEKDAY_HEADER_HEIGHT,
});
import { useScheduleIndexController } from '../../hooks/useScheduleIndexController';
import { ScheduleIndexCalendarPrimaryLayer } from './ScheduleIndexCalendarPrimaryLayer';
import CalendarScopeFilters from '../calendar/CalendarScopeFilters';
import { ScheduleIndexCalendarOverlayMenus } from './ScheduleIndexCalendarOverlayMenus';

type Props = { initialCalendarViewMode: CalendarViewModePreference };

/** 일정 목록 컨트롤러가 준비한 달력, 검색 결과, 툴바와 모달을 화면에 조합합니다. */
export function ScheduleIndexScreenContent({ initialCalendarViewMode }: Props) {
  const onStartupCalendarLayout = React.useContext(StartupCalendarReadyContext);
  const controller = useScheduleIndexController(initialCalendarViewMode);
  const {
    isFocused,
    insets,
    mode,
    colors,
    state,
    modalVisible,
    quickModalVisible,
    quickInputRequest,
    addFormsPrewarmed,
    formInitialValues,
    calendarViewMode,
    calendarDepth,
    dayViewMode,
    yearOverviewVisible,
    categoryLoading,
    categoryError,
    scheduleCalendars,
    activeCalendarScope,
    changeCalendarScope,
    calendarShareTarget,
    setCalendarShareTarget,
    firstDay,
    calendarScopeSelectorVisible,
    setCalendarScopeSelectorVisible,
    calendarScrollRequest,
    savedAgendaTarget,
    handleSavedStackPositionReady,
    dayTodayRequest,
    yearTodayRequest,
    yearOverviewPresentationRequest,
    reduceMotionEnabled,
    transitionMonthKey,
    dayModeTransitionFrom,
    isMonthViewTransitionActive,
    todayFocusTarget,
    retainedMonthAgendaPanelKind,
    outgoingMonthAgendaPanelKind,
    monthCalendarAnimatedHeight,
    monthCalendarAnimatedDayHeight,
    detailMonthMotionActive,
    dayModeTransition,
    quickMorphPresenterRef,
    manualMorphPresenterRef,
    selectedDay,
    todayKey,
    calendarDaysByDate,
    scheduleError,
    handleDayPageNavigationActiveChange,
    overviewYear,
    monthDisplaySelectedDay,
    monthDisplayFocusedMonth,
    dayDisplaySelectedDay,
    handleDetailMonthPreview,
    collapsedLiquidToolbarWidth,
    calendarContentTodayOpacity,
    calendarContentTodayTranslateY,
    calendarContentScale,
    monthAgendaIsOpen,
    monthDisplayHeight,
    detailMonthPageLayouts,
    monthAgendaPanelOpacity,
    monthAgendaSwapOutgoingOpacity,
    monthAgendaSwapIncomingOpacity,
    monthCalendarTargetHeight,
    handleMonthDisplayLayout,
    calendarContentTranslateX,
    yearOverviewTranslateX,
    monthDuringDayTranslateX,
    dayLayerTranslateX,
    usesLiquidViewModeControl,
    addMenuSourceWidth,
    isDayLayerVisible,
    handleAddModalMorphReady,
    handleQuickModalCloseStart,
    handleQuickModalClosed,
    handleScheduleModalClosed,
    calendarOverlayOwnsAccessibility,
    calendarHeaderOffset,
    calendarScopeFilterTop,
    showsCalendarScopeFilters,
    bottomBarHidden,
    stackBottomContentInset,
    isAnyDepthTransitionActive,
    loadSchedules,
    retryCategoryLoad,
    itemsArray,
    loadYearOverviewSchedules,
    yearOverviewItems,
    writableCategories,
    openFormCategoryManager,
    handleQuickAnalyze,
    handleVisibleMonthChange,
    handleSelectDay,
    addAndRevealItem,
    handleSelectDayFromDayDisplay,
    handleShiftDay,
    handleNavigateTodayFromDayDisplay,
    handleOpenScheduleFromDayDisplay,
    agendaReturnHighlight,
    getScheduleSwipeActions,
    requestScheduleQuickActions,
    handleOpenDay,
    handleTodayFocusReady,
    registerDetailMonthMotionCancel,
    handleDetailMonthMotionActiveChange,
    selectOverviewMonth,
    updateSharedCalendarContentMode,
    handleFirstDayChange,
    handleCalendarViewModeChange,
    bottomLeftActions,
    bottomRightActions,
    renderMonthAgendaPanelContent,
    agendaSheetRevealKey,
  } = controller;
  const { fontScale, height: windowHeight } = useWindowDimensions();
  const [agendaExpanded, setAgendaExpanded] = React.useState(false);
  const agendaExpansion = useSharedValue(0);
  const agendaDrag = useSharedValue(0);
  const monthHeight = monthDisplayHeight || windowHeight;
  const usesAgendaSheet = retainedMonthAgendaPanelKind === 'detail'
    && supportsMonthAgendaSheet(fontScale, monthHeight);
  const showCalendarBanner = calendarDepth === 'month'
    && (calendarViewMode === 'list' || (calendarViewMode === 'detail' && usesAgendaSheet && agendaExpanded))
    && isFocused && !yearOverviewVisible && !isAnyDepthTransitionActive && !isMonthViewTransitionActive
    && !modalVisible && !quickModalVisible && !calendarOverlayOwnsAccessibility
    && !calendarScopeSelectorVisible && !calendarShareTarget && !bottomBarHidden;
  const minimumAgendaHeight = MONTH_AGENDA_SHEET_HEADER_HEIGHT
    + MONTH_AGENDA_FIRST_ROW_HEIGHT + getFloatingActionBarClearance(insets.bottom);
  const expandedAgendaTop = useDerivedValue(() => (
    calendarHeaderOffset + CALENDAR_HEADER_SPACING
    + (monthCalendarAnimatedDayHeight.value || CALENDAR_DAY_HEIGHTS.detail)
    + MONTH_AGENDA_GRID_GAP
  ));
  const monthCalendarAnimatedStyle = useAnimatedStyle(() => {
    const height = monthCalendarAnimatedHeight.value;
    return height > 0 ? { height } : {};
  });
  const restingAgendaTop = useDerivedValue(() => (
    Math.max(expandedAgendaTop.value, Math.min(
      monthHeight - minimumAgendaHeight,
      monthCalendarAnimatedHeight.value + MONTH_AGENDA_GRID_GAP,
    ))
  ));
  const monthAgendaTop = useDerivedValue(() => {
    if (!usesAgendaSheet) return monthCalendarAnimatedHeight.value;

    const restingTop = restingAgendaTop.value;
    const expandedTop = expandedAgendaTop.value;
    const movingTop = restingTop + (expandedTop - restingTop) * agendaExpansion.value + agendaDrag.value;
    return Math.max(expandedTop, Math.min(restingTop, movingTop));
  });
  const monthAgendaFocus = useDerivedValue(() => {
    const availableTravel = restingAgendaTop.value - expandedAgendaTop.value;
    if (!usesAgendaSheet) return 0;
    if (availableTravel <= 0) return agendaExpansion.value;
    return (restingAgendaTop.value - monthAgendaTop.value) / availableTravel;
  });
  const monthAgendaSlotAnimatedStyle = useAnimatedStyle(() => {
    const top = monthAgendaTop.value;
    return { top: Math.max(0, top), opacity: top > 0 ? 1 : 0 };
  });
  const monthCalendarTargetLayerStyle = useAnimatedStyle(() => {
    const height = detailMonthMotionActive.value
      ? monthCalendarAnimatedHeight.value : monthCalendarTargetHeight.value;
    return height > 0 ? { height } : {};
  });

  React.useEffect(() => {
    if (calendarViewMode !== 'detail' || calendarDepth !== 'month') setAgendaExpanded(false);
    else if (agendaSheetRevealKey) setAgendaExpanded(true);
  }, [agendaSheetRevealKey, calendarViewMode, calendarDepth]);
  React.useEffect(() => {
    const target = agendaExpanded ? 1 : 0;
    const timing = { duration: 200, easing: Easing.out(Easing.cubic) };
    agendaExpansion.value = reduceMotionEnabled ? target : withTiming(target, timing);
    agendaDrag.value = reduceMotionEnabled ? 0 : withTiming(0, timing);
  }, [agendaExpanded, agendaDrag, agendaExpansion, reduceMotionEnabled]);
  const dragAgenda = React.useCallback((distance: number) => {
    agendaDrag.value = distance === 0 && !reduceMotionEnabled
      ? withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) })
      : distance;
  }, [agendaDrag, reduceMotionEnabled]);
  const yearDateTargets = React.useRef(new Map<string, View | Text>()).current;
  const yearHandoffMonthLayer = React.useRef<View>(null);
  const [yearHandoff, setYearHandoff] = React.useState<{ day: string; from: CalendarDatePoint } | null>(null);
  const clearYearHandoff = React.useCallback(() => setYearHandoff(null), []);
  const handleYearMonthPress = React.useCallback((year: number, month: number, from?: CalendarDatePoint) => {
    const day = getYearMonthSelection(year, month, selectedDay);
    if (selectOverviewMonth(year, month) && from && !reduceMotionEnabled && fontScale <= 1.25) {
      setYearHandoff({ day, from });
    }
  }, [fontScale, reduceMotionEnabled, selectOverviewMonth, selectedDay]);
  const saveAdvertising = useScheduleSaveAdvertising(isFocused, modalVisible || quickModalVisible);
  const saveWithAdvertising: typeof addAndRevealItem = async payload => {
    await addAndRevealItem(payload);
    // Do not interrupt urgent schedules or route users through an ad near departure.
    if (Date.parse(payload.startAt) > Date.now() + 60 * 60 * 1000) saveAdvertising.saved();
  };
  const closeQuickWithAdvertising = () => { handleQuickModalClosed(); saveAdvertising.closed(); };
  const closeManualWithAdvertising = () => { handleScheduleModalClosed(); saveAdvertising.closed(); };
  const showYearHandoff = isFocused && !reduceMotionEnabled && fontScale <= 1.25;
  React.useEffect(() => {
    if (!showYearHandoff) clearYearHandoff();
  }, [clearYearHandoff, showYearHandoff]);
  return (
    <CalendarYearDateTargets.Provider value={yearDateTargets}>
    <ScheduleRouteFocusBoundary
      focused={isFocused}
      onLayout={onStartupCalendarLayout ?? undefined}
      testID="schedule-index-route-root"
      style={[styles.root, { backgroundColor: colors.calendarBackground }]}
    >
      <StatusBar
        barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
      />

      <View
        pointerEvents="none"
        style={[
          styles.bottomMaterialLayer,
          mode === 'dark'
            ? styles.bottomMaterialLayerDark
            : styles.bottomMaterialLayerLight,
        ]}
      />

      <View
        pointerEvents={isAnyDepthTransitionActive ? 'none' : 'box-none'}
        accessibilityElementsHidden={calendarOverlayOwnsAccessibility}
        importantForAccessibility={
          calendarOverlayOwnsAccessibility ? 'no-hide-descendants' : 'auto'
        }
        style={styles.toolbarLayer}
      >
        <ScheduleIndexCalendarPrimaryLayer controller={controller} />
        {showsCalendarScopeFilters && !isAnyDepthTransitionActive && (
          <View
            pointerEvents="box-none"
            style={{ position: 'absolute', left: 0, right: 0, top: calendarScopeFilterTop }}
          >
            <CalendarScopeFilters
              calendars={scheduleCalendars}
              value={activeCalendarScope}
              onChange={changeCalendarScope}
            />
          </View>
        )}
        <ScheduleIndexCalendarOverlayMenus controller={controller} />
      </View>

      <Animated.View
        accessibilityElementsHidden={calendarOverlayOwnsAccessibility}
        importantForAccessibility={
          calendarOverlayOwnsAccessibility ? 'no-hide-descendants' : 'auto'
        }
        style={[
          styles.calendarContent,
          {
            opacity: calendarContentTodayOpacity,
            transform: [
              { translateX: calendarContentTranslateX },
              { translateY: calendarContentTodayTranslateY },
              { scale: calendarContentScale },
            ],
          },
        ]}
      >
        <View style={styles.displayStack}>
          <Animated.View
            ref={yearHandoffMonthLayer}
            collapsable={false}
            pointerEvents={
              !isAnyDepthTransitionActive &&
              calendarDepth === 'month' &&
              !yearOverviewVisible
                ? 'auto'
                : 'none'
            }
            accessibilityElementsHidden={
              calendarDepth !== 'month' ||
              isAnyDepthTransitionActive ||
              yearOverviewVisible
            }
            importantForAccessibility={
              calendarDepth === 'month' &&
              !isAnyDepthTransitionActive &&
              !yearOverviewVisible
                ? 'auto'
                : 'no-hide-descendants'
            }
            style={[
              styles.monthDisplayLayer,
              {
                backgroundColor: colors.calendarBackground,
                opacity: savedAgendaTarget?.stackPending ? 0 : 1,
                transform: [{ translateX: monthDuringDayTranslateX }],
              },
            ]}
            onLayout={handleMonthDisplayLayout}
          >
            <Reanimated.View
              collapsable={false}
              style={[styles.monthCalendarFrame, monthCalendarAnimatedStyle]}
            >
              <Reanimated.View
                style={[
                  styles.monthCalendarIncomingLayer,
                  monthCalendarTargetLayerStyle,
                ]}
              >
                <View
                  style={[
                    monthAgendaIsOpen
                      ? styles.monthCalendarLayerContentCompact
                      : styles.monthCalendarLayerContentFull,
                  ]}
                >
                  <CalendarWrapper
                    selectedDay={monthDisplaySelectedDay}
                    focusedMonth={monthDisplayFocusedMonth}
                    items={itemsArray}
                    calendarDaysByDate={calendarDaysByDate}
                    onSelectDay={handleSelectDay}
                    onOpenDay={handleOpenDay}
                    viewMode={calendarViewMode}
                    firstDay={firstDay}
                    scrollRequest={calendarScrollRequest}
                    savedDateTarget={savedAgendaTarget}
                    onSavedStackPositionReady={handleSavedStackPositionReady}
                    onVisibleMonthChange={handleVisibleMonthChange}
                    headerOffset={calendarHeaderOffset}
                    transitionMonthKey={transitionMonthKey ?? undefined}
                    transitionActive={isAnyDepthTransitionActive}
                    reduceMotionEnabled={reduceMotionEnabled}
                    todayFocusTarget={todayFocusTarget}
                    onTodayFocusReady={handleTodayFocusReady}
                    onRegisterDetailMonthMotionCancel={
                      registerDetailMonthMotionCancel
                    }
                    onDetailMonthPreview={handleDetailMonthPreview}
                    onCommitDetailMonth={handleSelectDay}
                    onDetailMonthMotionActiveChange={
                      handleDetailMonthMotionActiveChange
                    }
                    detailMonthMotionActive={detailMonthMotionActive}
                    animatedCalendarHeight={monthCalendarAnimatedHeight}
                    animatedDayHeight={monthCalendarAnimatedDayHeight}
                    monthAgendaFocus={usesAgendaSheet ? monthAgendaFocus : undefined}
                    monthAgendaExpanded={usesAgendaSheet && agendaExpanded}
                    detailMonthPageLayouts={detailMonthPageLayouts}
                    bottomContentInset={stackBottomContentInset}
                  />
                </View>
              </Reanimated.View>
            </Reanimated.View>

            {(monthAgendaIsOpen || isMonthViewTransitionActive) && (
              <Reanimated.View
                collapsable={false}
                style={[
                  styles.monthAgendaSlot,
                  monthAgendaSlotAnimatedStyle,
                ]}
              >
                <Animated.View
                  pointerEvents={
                    monthAgendaIsOpen && !isMonthViewTransitionActive
                      ? 'auto'
                      : 'none'
                  }
                  accessibilityElementsHidden={
                    !monthAgendaIsOpen || isMonthViewTransitionActive
                  }
                  importantForAccessibility={
                    monthAgendaIsOpen && !isMonthViewTransitionActive
                      ? 'auto'
                      : 'no-hide-descendants'
                  }
                  style={[
                    styles.monthAgendaMotion,
                    { opacity: monthAgendaPanelOpacity },
                  ]}
                >
                  {outgoingMonthAgendaPanelKind && (
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        styles.monthAgendaSwapLayer,
                        { opacity: monthAgendaSwapOutgoingOpacity },
                      ]}
                    >
                      {renderMonthAgendaPanelContent(
                        outgoingMonthAgendaPanelKind,
                      )}
                    </Animated.View>
                  )}
                  <Animated.View
                    style={[
                      styles.monthAgendaCurrentLayer,
                      outgoingMonthAgendaPanelKind
                        ? { opacity: monthAgendaSwapIncomingOpacity }
                        : null,
                    ]}
                  >
                    {renderMonthAgendaPanelContent(retainedMonthAgendaPanelKind, {
                      sheetDisclosure: usesAgendaSheet ? {
                        expanded: agendaExpanded,
                        onChange: setAgendaExpanded,
                        onDrag: dragAgenda,
                      } : undefined,
                      showCalendarBanner,
                    })}
                  </Animated.View>
                </Animated.View>
              </Reanimated.View>
            )}
          </Animated.View>

          {isDayLayerVisible && (
            <Animated.View
              pointerEvents={
                !isAnyDepthTransitionActive && calendarDepth === 'day'
                  ? 'auto'
                  : 'none'
              }
              accessibilityElementsHidden={
                calendarDepth !== 'day' || isAnyDepthTransitionActive
              }
              importantForAccessibility={
                calendarDepth === 'day' && !isAnyDepthTransitionActive
                  ? 'auto'
                  : 'no-hide-descendants'
              }
              style={[
                styles.dayDisplayLayer,
                {
                  backgroundColor: colors.calendarBackground,
                  transform: [{ translateX: dayLayerTranslateX }],
                },
              ]}
            >
              <MemoizedDayDisplay
                selectedDay={dayDisplaySelectedDay}
                firstDay={firstDay}
                dayViewMode={dayViewMode}
                todayKey={todayKey}
                items={itemsArray}
                loading={state.loading}
                error={sanitizeCalendarTransitionError(scheduleError)}
                topOffset={
                  insets.top +
                  DAY_WEEK_STRIP_TOP_OFFSET +
                  CALENDAR_CONTEXT_HEIGHT
                }
                bottomInset={insets.bottom}
                modeTransitionProgress={dayModeTransition}
                modeTransitionFrom={dayModeTransitionFrom}
                todayRequest={dayTodayRequest}
                reduceMotionEnabled={reduceMotionEnabled}
                onPageNavigationActiveChange={
                  handleDayPageNavigationActiveChange
                }
                onSelectDay={handleSelectDayFromDayDisplay}
                onNavigateToday={handleNavigateTodayFromDayDisplay}
                onShiftDay={handleShiftDay}
                onPressRetry={loadSchedules}
                onOpenSchedule={handleOpenScheduleFromDayDisplay}
                returnHighlight={agendaReturnHighlight}
                getScheduleSwipeActions={getScheduleSwipeActions}
                onRequestScheduleActions={requestScheduleQuickActions}
              />
            </Animated.View>
          )}
        </View>
      </Animated.View>

      <Animated.View
        pointerEvents={
          yearOverviewVisible && !isAnyDepthTransitionActive ? 'auto' : 'none'
        }
        {...getScheduleAccessibilityVisibility(
          yearOverviewVisible &&
            !isAnyDepthTransitionActive &&
            !calendarOverlayOwnsAccessibility,
        )}
        style={[
          styles.yearOverviewLayer,
          {
            opacity: yearOverviewVisible ? 1 : 0,
            backgroundColor: colors.calendarBackground,
            transform: [{ translateX: yearOverviewTranslateX }],
          },
        ]}
      >
        <CalendarYearOverviewModal
          year={overviewYear}
          selectedDay={selectedDay}
          firstDay={firstDay}
          items={yearOverviewItems}
          topInset={insets.top + CALENDAR_CONTEXT_HEIGHT}
          presentationRequest={yearOverviewPresentationRequest}
          todayRequest={yearTodayRequest}
          visible={yearOverviewVisible}
          reduceMotionEnabled={reduceMotionEnabled}
          onSelectMonth={handleYearMonthPress}
          onVisibleYearChange={loadYearOverviewSchedules}
        />
      </Animated.View>

      {showYearHandoff && yearHandoff && (
        <CalendarYearDateHandoff request={yearHandoff} targets={yearDateTargets} monthLayer={yearHandoffMonthLayer}
          preferAgenda={calendarViewMode === 'list'} dark={mode === 'dark'} onFinish={clearYearHandoff} />
      )}

      <GlobalFloatingActionBar
        leftActions={bottomLeftActions}
        rightActions={bottomRightActions}
        bottomInset={insets.bottom}
        hidden={bottomBarHidden}
        reduceMotionEnabled={reduceMotionEnabled}
        disabled={isAnyDepthTransitionActive || calendarOverlayOwnsAccessibility}
      />

      <CalendarScopeSheet
        visible={calendarScopeSelectorVisible}
        reduceMotionEnabled={reduceMotionEnabled}
        calendars={scheduleCalendars}
        categories={state.categories}
        categoryLoading={categoryLoading}
        categoryError={categoryError}
        onRetryCategories={retryCategoryLoad}
        value={activeCalendarScope}
        onChange={changeCalendarScope}
        onShareCalendar={setCalendarShareTarget}
        onCloseShare={() => setCalendarShareTarget(null)}
        firstDay={firstDay}
        onChangeFirstDay={handleFirstDayChange}
        calendarLayout={calendarDepth === 'month' ? {
          value: calendarViewMode,
          onChange: handleCalendarViewModeChange,
        } : undefined}
        onClose={() => setCalendarScopeSelectorVisible(false)}
        shareContent={calendarShareTarget ? (
          <ShareInvitationSheet
            embedded
            visible
            resourceType="calendar"
            resourceId={calendarShareTarget.id.toString()}
            title={calendarShareTarget.title}
            subtitle={calendarShareTarget.defaultContentMode === 'SCHEDULE_AND_TRAVEL'
              ? '일정 + 각자 경로' : '일정만'}
            initialContentMode={calendarShareTarget.defaultContentMode}
            onCalendarContentModeChange={updateSharedCalendarContentMode}
            onClose={() => setCalendarShareTarget(null)}
          />
        ) : undefined}
      />

      <MemoizedQuickScheduleModal
        visible={quickModalVisible}
        requestedInput={quickInputRequest}
        prewarm={addFormsPrewarmed}
        resumeDrafts
        morphPresenterRef={quickMorphPresenterRef}
        onClose={closeQuickWithAdvertising}
        onCloseStart={handleQuickModalCloseStart}
        onAnalyze={handleQuickAnalyze}
        onSave={saveWithAdvertising}
        onFeedback={async feedback => {
          await recordQuickScheduleReliabilityFeedbackDurably(feedback);
        }}
        defaultDay={selectedDay}
        defaultCategory={writableCategories[0]}
        categories={writableCategories}
        categoryError={categoryError}
        onRetryCategories={retryCategoryLoad}
        sourceTopOffset={LIQUID_TOOLBAR_TOP_OFFSET}
        sourceWidth={addMenuSourceWidth}
        sourceHeight={LIQUID_TOOLBAR_ADD_DROPDOWN_HEIGHT}
        closeTargetWidth={collapsedLiquidToolbarWidth}
        sourceRightOffset={
          usesLiquidViewModeControl
            ? ADD_MENU_SOURCE.nativeRightInset
            : ADD_MENU_SOURCE.fallbackRightInset
        }
        onMorphReady={handleAddModalMorphReady}
      />

      <MemoizedScheduleNewModal
        visible={modalVisible}
        prewarm={addFormsPrewarmed}
        morphPresenterRef={manualMorphPresenterRef}
        onClose={closeManualWithAdvertising}
        onCloseStart={handleQuickModalCloseStart}
        onSubmit={saveWithAdvertising}
        categories={writableCategories}
        categoryError={categoryError}
        categoryLoading={categoryLoading}
        onRetryCategories={retryCategoryLoad}
        defaultDay={selectedDay}
        initialValues={formInitialValues}
        onManageCategories={openFormCategoryManager}
        presentation="morph"
        sourceTopOffset={LIQUID_TOOLBAR_TOP_OFFSET}
        sourceWidth={addMenuSourceWidth}
        sourceHeight={LIQUID_TOOLBAR_ADD_DROPDOWN_HEIGHT}
        closeTargetWidth={collapsedLiquidToolbarWidth}
        sourceRightOffset={
          usesLiquidViewModeControl
            ? ADD_MENU_SOURCE.nativeRightInset
            : ADD_MENU_SOURCE.fallbackRightInset
        }
        onMorphReady={handleAddModalMorphReady}
      />
    </ScheduleRouteFocusBoundary>
    </CalendarYearDateTargets.Provider>
  );
}
