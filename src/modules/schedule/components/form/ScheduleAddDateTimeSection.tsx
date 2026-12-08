import ScheduleStartReminderRow from "./ScheduleStartReminderRow";
import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import { Animated, Platform, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import '../calendar/calendarKoreanLocale';

import styles from './ScheduleAddModal.styles';
import { useScheduleFormGroup } from './ScheduleFormGroup';
import ScheduleDateTimeFields from './ScheduleDateTimeFields';
import { mergeDateTime } from './scheduleAddModalModel';
import type { ScheduleAddModalController } from './useScheduleAddModalController';

type Props = {
  /** 상위 훅이 관리하는 날짜, 시간, 피커 애니메이션 상태와 변경 이벤트입니다. */
  controller: ScheduleAddModalController;
  largeText?: boolean;
};

/**
 * 일정 추가 폼의 종일 여부, 시작·종료 일시, 달력·시간 피커를 렌더링합니다.
 *
 * 값의 정합성과 피커 전환 애니메이션은 상위 컨트롤러가 담당합니다. 이 컴포넌트는
 * 사용자 입력을 해당 이벤트로 전달하고 현재 선택 상태를 접근성 속성과 시각 강조에
 * 일관되게 반영합니다.
 */
export default function ScheduleAddDateTimeSection({ controller, largeText = false }: Props) {
  const {
    calendarSelected, calendarTheme, colors, contentFade, displayPicker, endTime,
    heightAnim, isDisplayDate, isDisplayTime, mode, onDayPress, onTimeChange, outerOpacity,
  } = controller;
  const { group } = useScheduleFormGroup();
  const appointment = mergeDateTime(controller.startDay, controller.startTime);
  return (
    <View testID="schedule-add-time-group" style={group}>
      <ScheduleDateTimeFields
        variant="add"
        categoryId={controller.category?.id}
        largeText={largeText}
        appointment={appointment}
        endDay={controller.endDay}
        endTime={endTime}
        allDay={controller.allDay}
        hasEndTime={controller.hasEndTime}
        picker={controller.picker}
        togglePicker={controller.togglePicker}
        handleAllDayChange={controller.handleAllDayChange}
        handleEndTimeEnabledChange={controller.handleEndTimeEnabledChange}
        travel={controller.routeReady ? {
          routeInfo: controller.routeInfo,
          routePlannedArrivalAt: controller.routePlannedArrivalAt,
          travelMinutes: controller.travelMinutes,
          onArrivalLeadChange: controller.onArrivalLeadChange,
          onArrivalLeadReset: controller.onArrivalLeadReset,
          arrivalLeadOverridden: controller.arrivalLeadOverridden,
          arrivalDisabled: controller.submitting,
        } : undefined}
        arrivalLead={controller.arrivalLead}
      />

      <ScheduleStartReminderRow visible={!controller.startReminderRoutePresent && !controller.allDay}
        value={controller.startReminderLead} onChange={controller.onStartReminderChange} disabled={controller.submitting} />
      <Animated.View
        style={[
          styles.pickerContainer,
          {
            maxHeight: heightAnim,
            opacity: outerOpacity,
            marginBottom: outerOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 14],
            }),
          },
        ]}
      >
        <Animated.View style={{ opacity: contentFade }}>
          {isDisplayDate && (
            <Calendar
              monthFormat="yyyy년 M월"
              key={`${mode}-${displayPicker}`}
              current={calendarSelected}
              onDayPress={onDayPress}
              markedDates={{
                [calendarSelected]: {
                  selected: true,
                  selectedColor: colors.selectedDayBg,
                  selectedTextColor: colors.selectedDayText,
                },
              }}
              theme={{ ...calendarTheme, calendarBackground: 'transparent' }}
            />
          )}
          {isDisplayTime && (
            <DateTimePicker
              value={displayPicker === 'startTime' ? appointment : endTime}
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              themeVariant={mode === 'dark' ? 'dark' : 'light'}
              is24Hour
              onChange={onTimeChange}
            />
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
}
