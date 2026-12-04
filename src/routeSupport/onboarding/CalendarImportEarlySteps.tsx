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
            <Text accessibilityRole="header" style={styles.title}>
              약속에 맞춰{'\n'}출발 알림을 받아요
            </Text>
            <Text lineBreakStrategyIOS="hangul-word" style={styles.subtitle}>
              일정에 경로를 추가하면 출발 알림을 설정할 수 있어요.
            </Text>
          </View>

          <View
            accessible
            accessibilityLabel="예시 일정. 친구와 약속, 오후 3시 강남역. 권장 출발 오후 2시 20분."
            style={styles.introExample}
          >
            <Text style={styles.introExampleLabel}>예시 일정</Text>
            <View style={styles.introExampleEvent}>
              <Ionicons accessible={false} importantForAccessibility="no"
                name="calendar-outline"
                size={22}
                color={colors.textPrimary}
              />
              <View style={styles.introExampleEventCopy}>
                <Text style={styles.introExampleTitle}>친구와 약속</Text>
                <Text style={styles.introExampleDetails}>오후 3:00 · 강남역</Text>
              </View>
            </View>
            <View style={styles.introExampleDeparture}>
              <Ionicons accessible={false} importantForAccessibility="no"
                name="navigate-outline"
                size={20}
                color={styles.introExampleDepartureText.color}
              />
              <Text style={styles.introExampleDepartureText}>
                권장 출발 <Text style={styles.introExampleDepartureTime}>오후 2:20</Text>
              </Text>
            </View>
          </View>
        </View>
      )}

      {step === 'provider' && (
        <View style={styles.stepWrap}>
          <Text accessibilityRole="header" style={styles.title}>어느 캘린더를{'\n'}가져올까요?</Text>
          <Text style={styles.subtitle}>
            두 캘린더를 모두 선택할 수 있어요.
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
            캘린더 가져오기 동의
          </Text>
          <Text lineBreakStrategyIOS="hangul-word" style={styles.subtitle}>
            원본은 그대로 두고, 선택한 일정만 NoLate에 복사해요.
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
