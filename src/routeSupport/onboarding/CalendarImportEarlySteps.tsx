import { Ionicons } from '@expo/vector-icons';
import { Image, Text, View } from 'react-native';

import NoLateLoadingMark from '../../ui/NoLateLoadingMark';
import type { AppColors } from '../../modules/theme/ThemeContext';
import { ProviderOptionRow } from './CalendarImportCandidates';
import { CalendarConsentChecklist } from './CalendarImportConsent';
import {
  CURATION_APP_LOGO,
  SCAN_MESSAGES,
  type CalendarConsentId,
  type CalendarConsentItem,
  type CalendarProviderId,
  type CalendarProviderOption,
  type OnboardingStep,
} from './calendarImportModel';
import type { createCalendarImportStyles } from './calendarImportStyles';

type CalendarImportEarlyStepsProps = {
  step: OnboardingStep;
  isManagementEntry: boolean;
  styles: ReturnType<typeof createCalendarImportStyles>;
  colors: AppColors;
  providerOptions: CalendarProviderOption[];
  selectedProviderIds: Set<CalendarProviderId>;
  onToggleProvider: (id: CalendarProviderId) => void;
  calendarConsentItems: CalendarConsentItem[];
  acceptedCalendarConsentIds: Set<CalendarConsentId>;
  expandedCalendarConsentIds: Set<CalendarConsentId>;
  allCalendarConsentsAccepted: boolean;
  onToggleAllCalendarConsents: () => void;
  onToggleCalendarConsent: (id: CalendarConsentId) => void;
  onToggleCalendarConsentDetail: (id: CalendarConsentId) => void;
  errorMessage: string | null;
  scanStage: number;
  scanStatusMessage: string;
};

const exampleWeek = ['일', '월', '화', '수', '목', '금', '토'];

/** 소개부터 공급자 선택, 동의, 스캔까지의 초기 큐레이션 단계를 표시합니다. */
export default function CalendarImportEarlySteps({
  step,
  isManagementEntry,
  styles,
  colors,
  providerOptions,
  selectedProviderIds,
  onToggleProvider,
  calendarConsentItems,
  acceptedCalendarConsentIds,
  expandedCalendarConsentIds,
  allCalendarConsentsAccepted,
  onToggleAllCalendarConsents,
  onToggleCalendarConsent,
  onToggleCalendarConsentDetail,
  errorMessage,
  scanStage,
  scanStatusMessage,
}: CalendarImportEarlyStepsProps) {
  return (
    <>
      {step === 'intro' && isManagementEntry && (
        <View style={[styles.stepWrap, styles.introWrap]}>
          <View style={styles.introLogoWrap}>
            <Image
              source={CURATION_APP_LOGO}
              resizeMode="cover"
              style={styles.introLogoImage}
            />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            캘린더 일정 가져오기
          </Text>
          <Text style={styles.subtitle}>
            선택한 일정만 NoLate에 복사해요.
          </Text>
        </View>
      )}

      {step === 'intro' && !isManagementEntry && (
        <View style={styles.introPreviewWrap}>
          <View style={styles.introPreviewHeading}>
            <Text accessibilityRole="header" style={styles.introTitle}>
              언제 출발할지{'\n'}알려드려요
            </Text>
            <Text lineBreakStrategyIOS="hangul-word" style={styles.subtitle}>
              캘린더에서 일정을 가져온 뒤 경로를 설정하면 출발 알림을 받을 수 있어요.
            </Text>
          </View>

          <View
            testID="curation-calendar-example"
            accessible
            accessibilityLabel="예시 일정. 12월 12일 토요일, 친구와 점심. 오후 3시 강남역. 예상 출발 오후 2시 20분."
            style={styles.introExample}
          >
            <View style={styles.introExampleWeek}>
              {exampleWeek.map((weekday, index) => {
                const selected = index === exampleWeek.length - 1;
                return (
                  <View key={weekday} style={styles.introExampleDay}>
                    <Text maxFontSizeMultiplier={1.35} style={styles.introExampleWeekday}>{weekday}</Text>
                    <View style={[styles.introExampleDate, selected && styles.introExampleDateSelected]}>
                      <Text maxFontSizeMultiplier={1.35} style={[
                        styles.introExampleDateText,
                        selected && styles.introExampleDateTextSelected,
                      ]}>{6 + index}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            <View style={styles.introExampleAgenda}>
              <View style={styles.introExampleHeading}>
                <Text style={styles.introExampleTitle}>12월 12일 토요일</Text>
                <Text style={styles.introExampleLabel}>예시 일정</Text>
              </View>
              <View style={styles.introExampleEvent}>
                <View style={styles.introExampleDeparture}>
                  <Text style={styles.introExampleDepartureTime}>오후 2:20</Text>
                  <Text style={styles.introExampleLabel}>예상 출발</Text>
                </View>
                <View style={styles.introExampleCategoryDot} />
                <View style={styles.introExampleEventCopy}>
                  <Text style={styles.introExampleEventTitle}>친구와 점심</Text>
                  <View style={styles.introExampleLocationRow}>
                    <Ionicons accessible={false} importantForAccessibility="no"
                      name="location-outline" size={15} style={styles.introExampleLocationIcon} />
                    <Text style={styles.introExampleDetails}>강남역 · 오후 3:00</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
      )}

      {step === 'provider' && (
        <View style={styles.stepWrap}>
          <Text accessibilityRole="header" lineBreakStrategyIOS="hangul-word" style={styles.title}>캘린더를 선택해 주세요</Text>
          <Text lineBreakStrategyIOS="hangul-word" style={styles.subtitle}>
            여러 캘린더를 함께 선택할 수 있어요.
          </Text>

          <View style={styles.providerList}>
            {providerOptions.map(provider => (
              <ProviderOptionRow
                key={provider.id}
                provider={provider}
                selected={selectedProviderIds.has(provider.id)}
                onPress={() => onToggleProvider(provider.id)}
              />
            ))}
          </View>
        </View>
      )}

      {step === 'permission' && (
        <View style={styles.stepWrap}>
          <Text accessibilityRole="header" style={styles.title}>
            캘린더 이용 동의
          </Text>
          <Text lineBreakStrategyIOS="hangul-word" style={styles.subtitle}>
            원본 일정은 그대로 남아요. 고른 일정만 NoLate에 추가돼요.
          </Text>
          {errorMessage ? (
            <View accessibilityLiveRegion="polite" style={styles.inlineNotice}>
              <Ionicons accessible={false} importantForAccessibility="no"
                name="information-circle-outline"
                size={18}
                color={colors.textSecondary}
              />
              <Text style={styles.inlineNoticeText}>{errorMessage}</Text>
            </View>
          ) : null}
          <CalendarConsentChecklist
            items={calendarConsentItems}
            acceptedIds={acceptedCalendarConsentIds}
            expandedIds={expandedCalendarConsentIds}
            allAccepted={allCalendarConsentsAccepted}
            onToggleAll={onToggleAllCalendarConsents}
            onToggleItem={onToggleCalendarConsent}
            onToggleDetail={onToggleCalendarConsentDetail}
          />
        </View>
      )}

      {step === 'scanning' && (
        <View style={styles.stepWrap}>
          <View style={styles.centeredStatusHeader}>
            <View accessible accessibilityRole="progressbar" accessibilityLabel="캘린더 가져오기"
              accessibilityValue={{ min: 1, now: scanStage + 1, max: SCAN_MESSAGES.length, text: SCAN_MESSAGES[scanStage] }}>
              <NoLateLoadingMark size={82} delayMs={0} />
            </View>
            <Text accessibilityRole="header" style={[styles.title, styles.scanLoadingTitle]}>가져올 일정을{'\n'}찾고 있어요</Text>
            <Text style={[styles.subtitle, { textAlign: 'center' }]}>
              {scanStatusMessage}
            </Text>
          </View>
        </View>
      )}
    </>
  );
}
