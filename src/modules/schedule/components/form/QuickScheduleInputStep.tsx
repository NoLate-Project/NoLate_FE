import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import type { ImagePickerAsset } from "expo-image-picker";
import Reanimated, { FadeIn, ReduceMotion } from "react-native-reanimated";

import BrandedLoader from "../../../../ui/BrandedLoader";
import { createQuickScheduleModalStyles } from "./QuickScheduleModal.styles";
import QuickSchedulePhotoScanEffect from "./QuickSchedulePhotoScanEffect";
import QuickScheduleOfficialVoiceRing from "./QuickScheduleOfficialVoiceRing";

import {
  BLUE,
  EXPANDED_CARD_RADIUS,
  INPUT_MODES,
  QUICK_TEXT_EXAMPLE,
  QUICK_TEXT_LIMIT,
  type FlowStep,
  type InputMode,
} from "./quickScheduleModalModel";

type QuickScheduleInputColors = {
  border: string;
  inputBorder: string;
  inputBorderFocused: string;
  inputPlaceholder: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
};

const photoTextEntrance = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const modePanelEntry = FadeIn.duration(160).reduceMotion(ReduceMotion.System);

type QuickScheduleInputStepProps = {
  canSubmit: boolean;
  cardBorderColor: string;
  colors: QuickScheduleInputColors;
  flowStep: FlowStep;
  focusOnReturn: boolean;
  handleModeLayout: (
    key: InputMode,
  ) => (event: LayoutChangeEvent) => void;
  handleModePress: (mode: InputMode) => void;
  inputBackground: string;
  inputMode: InputMode;
  inputRef: RefObject<TextInput | null>;
  isPhotoRecognizing: boolean;
  isVoiceFinalizing: boolean;
  keyboardVisible: boolean;
  mediaPanelBackground: string;
  mode: string;
  modeIndicatorAnimatedStyle: StyleProp<ViewStyle>;
  onPhotoActionSheet: () => void;
  onPhotoRecognitionRetry: () => void;
  onPhotoTranscriptChange: (value: string) => void;
  onRemovePhoto: () => void;
  onStartVoiceRecording: () => void;
  onStopVoiceRecording: () => void;
  onSubmit: () => void;
  onVoiceTranscriptChange: (value: string) => void;
  photoErrorBorder: string;
  photoErrorSurface: string;
  photoErrorTitleColor: string;
  photoNeedsReview: boolean;
  photoRecognitionError: string;
  photoScanFrameStyle: StyleProp<ViewStyle>;
  photoTranscript: string;
  photoTranscriptTruncated: boolean;
  segmentedBackground: string;
  selectedModeBackground: string;
  selectedPhoto: ImagePickerAsset | null;
  submitting: boolean;
  showSubmitProgress?: boolean;
  text: string;
  setText: Dispatch<SetStateAction<string>>;
  voiceControlMeta: string;
  voiceControlTitle: string;
  voiceMeterLevel: number;
  voiceInputIssue: "permission" | "service" | null;
  voiceTranscript: string;
  voiceTranscriptTruncated: boolean;
  voiceUri: string | null;
  isVoiceRecording: boolean;
};

/** 빠른 일정의 텍스트·사진·음성 입력 탭과 공통 제출 버튼을 표시한다. */
export function QuickScheduleInputStep({
  canSubmit,
  cardBorderColor,
  colors,
  flowStep,
  focusOnReturn,
  handleModeLayout,
  handleModePress,
  inputBackground,
  inputMode,
  inputRef,
  isPhotoRecognizing,
  isVoiceFinalizing,
  keyboardVisible,
  mediaPanelBackground,
  mode,
  modeIndicatorAnimatedStyle,
  onPhotoActionSheet,
  onPhotoRecognitionRetry,
  onPhotoTranscriptChange,
  onRemovePhoto,
  onStartVoiceRecording,
  onStopVoiceRecording,
  onSubmit,
  onVoiceTranscriptChange,
  photoErrorBorder,
  photoErrorSurface,
  photoErrorTitleColor,
  photoNeedsReview,
  photoRecognitionError,
  photoScanFrameStyle,
  photoTranscript,
  photoTranscriptTruncated,
  segmentedBackground,
  selectedModeBackground,
  selectedPhoto,
  submitting,
  showSubmitProgress = true,
  text,
  setText,
  voiceControlMeta,
  voiceControlTitle,
  voiceMeterLevel,
  voiceInputIssue,
  voiceTranscript,
  voiceTranscriptTruncated,
  voiceUri,
  isVoiceRecording,
}: QuickScheduleInputStepProps) {
  const largeText = useWindowDimensions().fontScale > 1.35;
  const [textFocused, setTextFocused] = useState(false);
  const secondaryInk = mode === "dark" && !largeText ? "#A1A1A8" : colors.textSecondary;
  const canSelectPhoto = inputMode === "photo" && !selectedPhoto;
  const showInactiveSubmit = !canSubmit && !submitting;
  const scrollRef = useRef<ScrollView>(null);
  const scrollContentRef = useRef<View>(null!);
  const scrollOffset = useRef(0);
  const lastMode = useRef(inputMode);
  const modeChanged = lastMode.current !== inputMode;

  useEffect(() => {
    if (!focusOnReturn) return;
    const field = inputRef.current;
    const frame = requestAnimationFrame(() => field?.focus());
    return () => cancelAnimationFrame(frame);
  }, [focusOnReturn, inputRef]);

  useLayoutEffect(() => {
    if (lastMode.current === inputMode) return;
    lastMode.current = inputMode;
    scrollOffset.current = 0;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [inputMode]);

  const revealFocusedInput = ({ nativeEvent }: LayoutChangeEvent) => {
    if (!keyboardVisible || nativeEvent.layout.height <= 0) return;
    const focusedInput = TextInput.State.currentlyFocusedInput();
    const content = scrollContentRef.current;
    if (!focusedInput || !content) return;

    const viewportHeight = nativeEvent.layout.height;
    focusedInput.measureLayout(content, (_left, top, _width, height) => {
      if (TextInput.State.currentlyFocusedInput() !== focusedInput) return;
      const targetOffset = top + Math.min(height, viewportHeight - 8) + 8 - viewportHeight;
      if (targetOffset > scrollOffset.current) {
        scrollRef.current?.scrollTo({ y: targetOffset, animated: false });
      }
    });
  };
  const modeSelector = (
    <View
      style={[
        styles.modeSelector,
        largeText && styles.modeSelectorLarge,
        {
          backgroundColor: segmentedBackground,
          borderColor: cardBorderColor,
        },
      ]}
    >
      <Reanimated.View
        pointerEvents="none"
        style={[
          styles.modeSelectorIndicator,
          {
            backgroundColor: selectedModeBackground,
            borderColor: cardBorderColor,
          },
          modeIndicatorAnimatedStyle,
        ]}
      />
      {INPUT_MODES.map(item => {
        const selected = item.key === inputMode;
        return (
          <Pressable
            key={item.key}
            onLayout={handleModeLayout(item.key)}
            onPress={() => handleModePress(item.key)}
            disabled={
              submitting || isVoiceFinalizing || flowStep !== "input"
            }
            accessibilityRole="tab"
            accessibilityLabel={item.accessibilityLabel}
            accessibilityState={{
              selected,
              disabled:
                submitting || isVoiceFinalizing || flowStep !== "input",
            }}
            style={({ pressed }) => [
              styles.modeButton,
              largeText && styles.modeButtonLarge,
              selected && styles.modeButtonSelected,
              { opacity: pressed ? 0.7 : submitting ? 0.48 : 1 },
            ]}
          >
            <Ionicons
              accessible={false}
              name={!largeText && item.key === "text" ? "pencil-outline" : item.icon}
              size={17}
              color={selected ? BLUE : secondaryInk}
            />
            <Text
              numberOfLines={largeText ? 1 : undefined}
              maxFontSizeMultiplier={largeText ? 2 : undefined}
              style={[
                styles.modeText,
                {
                  color: selected
                    ? colors.textPrimary
                    : secondaryInk,
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  return (
    <View style={styles.inputStep}>
      {modeSelector}
      <ScrollView
        ref={scrollRef}
        testID="quick-schedule-input-scroll"
        innerViewRef={scrollContentRef}
        onLayout={revealFocusedInput}
        onScroll={({ nativeEvent }) => { scrollOffset.current = nativeEvent.contentOffset.y; }}
        scrollEventThrottle={32}
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.inputStepScroll}
        contentContainerStyle={styles.inputStepScrollContent}
      >
        <Reanimated.View key={inputMode} entering={modeChanged ? modePanelEntry : undefined}>
        {inputMode === "text" && (
          <View style={styles.textModeContent}>
            {largeText && <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>일정 내용</Text>
            </View>}
            <View style={[styles.inputWrap, largeText && styles.inputWrapLarge, {
              backgroundColor: largeText ? colors.surface : mediaPanelBackground,
              borderColor: largeText
                ? text.length > 0 ? colors.inputBorderFocused : colors.inputBorder
                : textFocused ? BLUE : cardBorderColor,
            }]}>
              <TextInput
                ref={inputRef}
                testID="quick-schedule-input-text"
                lineBreakStrategyIOS="hangul-word"
                accessibilityLabel="빠른 일정 문장"
                editable={!submitting}
                multiline
                maxLength={QUICK_TEXT_LIMIT}
                value={text}
                onChangeText={setText}
                onFocus={() => setTextFocused(true)}
                onBlur={() => setTextFocused(false)}
                onSubmitEditing={onSubmit}
                placeholder={`예) ${QUICK_TEXT_EXAMPLE}`}
                placeholderTextColor={secondaryInk}
                returnKeyType="done"
                selectionColor={BLUE}
                style={[styles.input, largeText && styles.inputLarge, { color: colors.textPrimary }]}
              />
              {text.length >= QUICK_TEXT_LIMIT * 0.8 && (
                <View style={[styles.counterPill, largeText && styles.counterPillLarge]}>
                  <Text style={[styles.counter, { color: secondaryInk }]}>{text.length}/{QUICK_TEXT_LIMIT}</Text>
                </View>
              )}
            </View>
            {text.length === 0 && (
              <Pressable
                testID="quick-schedule-text-example"
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => setText(current => current || QUICK_TEXT_EXAMPLE)}
                style={({ pressed }) => [styles.textSampleButton, { opacity: pressed ? 0.65 : 1 }]}
              >
                <Text style={[styles.textSampleButtonLabel, {
                  backgroundColor: largeText ? colors.surface : "transparent",
                  borderColor: largeText ? colors.inputBorder : "transparent",
                  color: largeText ? colors.textPrimary : colors.textSecondary,
                }, !largeText && styles.textSampleButtonLabelPlain]}>예시 넣기</Text>
              </Pressable>
            )}
          </View>
        )}

        {inputMode === "photo" && (
          <View style={styles.photoModeContent}>
            {selectedPhoto?.uri ? (
              <>
                <View testID="quick-schedule-photo-preview" style={[
                  styles.photoPreviewButton,
                  photoRecognitionError && styles.photoPreviewRecovery,
                  { borderColor: colors.border },
                ]}>
                  <View style={styles.photoImageStage}>
                    <QuickSchedulePhotoScanEffect
                      active={isPhotoRecognizing}
                      accessibilityLabel={isPhotoRecognizing ? "사진에서 일정 내용 읽는 중" : undefined}
                      borderRadius={14}
                      style={[styles.photoScanFrame, photoScanFrameStyle, photoRecognitionError && styles.photoScanFrameRecovery]}
                    >
                      <Image source={{ uri: selectedPhoto.uri }} resizeMode="contain" style={styles.photoImage} />
                    </QuickSchedulePhotoScanEffect>
                  </View>
                </View>
                <View style={styles.photoActionsRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="선택한 사진 변경"
                    disabled={submitting || isVoiceFinalizing}
                    onPress={onPhotoActionSheet}
                    style={styles.photoChangeButton}
                  >
                    <Ionicons accessible={false} name="images-outline" size={18} color={colors.textPrimary} />
                    <Text style={[styles.photoChangeButtonText, { color: colors.textPrimary }]}>사진 바꾸기</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="선택한 사진 제거"
                    disabled={submitting}
                    onPress={onRemovePhoto}
                    style={styles.photoRemoveButton}
                  >
                    <Ionicons accessible={false} name="trash-outline" size={19} color={colors.textSecondary} />
                  </Pressable>
                </View>
              </>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="사진 선택"
                accessibilityHint="사진 촬영 또는 사진 앱 선택 메뉴가 열립니다"
                accessibilityState={{ disabled: submitting || isVoiceFinalizing }}
                disabled={submitting || isVoiceFinalizing}
                onPress={onPhotoActionSheet}
                style={({ pressed }) => [styles.photoEmptyAction, {
                  backgroundColor: largeText ? mediaPanelBackground : BLUE,
                  borderColor: largeText ? colors.inputBorder : "transparent",
                  opacity: pressed ? 0.72 : 1,
                }]}
              >
                <Ionicons accessible={false} name="image-outline" size={20} color={largeText ? BLUE : "#FFFFFF"} />
                <Text style={[styles.photoEmptyActionText, { color: largeText ? colors.textPrimary : "#FFFFFF" }]}>사진 선택하기</Text>
              </Pressable>
            )}

            {selectedPhoto && (
              <View style={[
                styles.photoTranscriptWrap,
                isPhotoRecognizing && !photoRecognitionError && styles.photoTranscriptPending,
                { backgroundColor: mode === "dark" ? "#151821" : "#F8FAFD", borderColor: colors.inputBorder },
              ]}>
                {isPhotoRecognizing && !photoRecognitionError && (
                  <View style={styles.photoTranscriptHeader} accessibilityLiveRegion="polite">
                    <BrandedLoader size="inline" accessibilityLabel="사진 읽는 중" />
                    <Text style={[styles.photoTranscriptLabel, { color: colors.textPrimary }]}>사진을 읽고 있어요</Text>
                  </View>
                )}

                {(!isPhotoRecognizing || Boolean(photoRecognitionError)) && (
                  <>
                    {photoRecognitionError && (
                      <View style={isPhotoRecognizing ? styles.photoTranscriptHeader : [styles.photoRecognitionErrorWrap, { backgroundColor: photoErrorSurface, borderColor: photoErrorBorder }]}>
                        {!isPhotoRecognizing && (
                          <Text accessibilityLiveRegion="polite" style={[styles.photoRecognitionErrorTitle, { color: photoErrorTitleColor }]}>
                            일정 내용을 찾지 못했어요
                          </Text>
                        )}
                        <Pressable accessibilityRole="button" accessibilityLabel="사진 내용 다시 읽기"
                          accessibilityState={{ busy: isPhotoRecognizing, disabled: isPhotoRecognizing || submitting }}
                          disabled={isPhotoRecognizing || submitting}
                          onPress={onPhotoRecognitionRetry}
                          style={({ pressed }) => [isPhotoRecognizing ? styles.photoTranscriptHeader : styles.photoRecognitionRetry, { opacity: pressed ? 0.72 : 1 }]}>
                          {isPhotoRecognizing ? <BrandedLoader size="inline" accessibilityLabel="사진 다시 읽는 중" /> :
                            <Ionicons accessible={false} name="refresh-outline" size={15} color={BLUE} />}
                          <Text style={isPhotoRecognizing ? [styles.photoTranscriptLabel, { color: colors.textPrimary }] : styles.photoRecognitionRetryText}>
                            {isPhotoRecognizing ? "사진을 다시 읽고 있어요" : "다시 읽기"}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                    <Reanimated.View entering={photoTextEntrance} style={styles.photoTranscriptInputWrap}>
                      <Text style={[styles.photoTranscriptInputLabel, { color: colors.textSecondary }]}>{photoRecognitionError ? "직접 입력" : "일정 문장"}</Text>
                      <TextInput
                        ref={inputRef}
                        testID="quick-schedule-photo-transcript"
                        accessibilityLabel={photoRecognitionError ? "일정 내용 직접 입력" : "사진에서 읽은 내용"}
                        editable={!submitting}
                        multiline
                        maxLength={QUICK_TEXT_LIMIT}
                        value={photoTranscript}
                        onChangeText={onPhotoTranscriptChange}
                        placeholder={photoRecognitionError ? "일정 내용을 직접 입력해 주세요." : undefined}
                        placeholderTextColor={colors.inputPlaceholder}
                        selectionColor={BLUE}
                        style={[styles.photoTranscriptInput, largeText && styles.photoTranscriptInputLarge, { color: colors.textPrimary }]}
                      />
                    </Reanimated.View>
                    {(photoNeedsReview || photoTranscriptTruncated) && !photoRecognitionError && (
                      <View style={styles.lowConfidenceNotice}>
                        <Ionicons accessible={false} name="alert-circle-outline" size={14} color="#F59E0B" />
                        <Text style={styles.lowConfidenceNoticeText}>{photoTranscriptTruncated ? "사진 내용 일부만 표시했어요. 빠진 내용이 있으면 추가해 주세요." : "날짜·시간·장소를 확인해 주세요."}</Text>
                      </View>
                    )}
                  </>
                )}
              </View>
            )}
          </View>
        )}

        {inputMode === "voice" && (
          <View style={[styles.voicePanel, voiceInputIssue !== null && styles.voicePermissionPanel, {
            backgroundColor: voiceInputIssue ? colors.surface : mediaPanelBackground,
            borderColor: colors.border,
          }, !largeText && styles.voicePanelFlat]}>
            {voiceInputIssue ? (
              <View style={styles.voicePermissionNotice}>
                <Text accessibilityLiveRegion="polite" style={[styles.voiceTitle, styles.voicePermissionCopy, { color: colors.textPrimary }]}>
                  {voiceInputIssue === "permission" ? "마이크를 사용할 수 없어요" : "지금은 음성 인식을 사용할 수 없어요"}
                </Text>
                {voiceInputIssue === "permission" && (
                  <Text lineBreakStrategyIOS="hangul-word" style={[styles.voiceMeta, styles.voicePermissionCopy, { color: colors.textSecondary }]}>
                    설정에서 마이크를 허용하거나 아래에 직접 입력해 주세요.
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={voiceInputIssue === "permission" ? "설정 열기" : "음성 인식 다시 시도"}
                  disabled={submitting || isVoiceFinalizing}
                  onPress={voiceInputIssue === "permission" ? () => { Linking.openSettings().catch(() => undefined); } : onStartVoiceRecording}
                  style={({ pressed }) => [styles.voiceSettingsButton, { borderColor: colors.border, opacity: pressed ? 0.66 : 1 }]}
                >
                  <Text style={styles.voiceSettingsText}>{voiceInputIssue === "permission" ? "설정 열기" : "음성 인식 다시 시도"}</Text>
                </Pressable>
              </View>
            ) : (
              <View style={[styles.voiceRecordControl, !largeText && styles.voiceRecordControlFlat]}>
                <View
                  testID="quick-schedule-voice-visual"
                  pointerEvents="none"
                  style={styles.voiceOrbWrap}
                >
                  <View style={styles.voiceRingFrame}>
                    <QuickScheduleOfficialVoiceRing
                      active={isVoiceRecording}
                      color={mode === "dark" ? "#75ADFF" : BLUE}
                      level={voiceMeterLevel}
                      theme={mode === "dark" ? "dark" : "light"}
                    />
                    {!isVoiceRecording && (isVoiceFinalizing
                      ? <BrandedLoader size="inline" accessibilityLabel="음성 내용을 확인하고 있어요" />
                      : <View accessible={false} style={[styles.voiceIdleRing, { borderColor: mode === "dark" ? "#365681" : "#CBDBF9" }]} />)}
                  </View>
                </View>
                {!isVoiceRecording && !isVoiceFinalizing && Boolean(voiceControlMeta) && (largeText || voiceControlMeta !== "예) 내일 오후 3시 서울역에서 회의") && (
                  <Text numberOfLines={2} style={[styles.voiceMeta, { color: colors.textSecondary }]}>{voiceControlMeta}</Text>
                )}
              </View>
            )}
            <View
              testID="quick-schedule-voice-transcript-panel"
              style={[styles.voiceTranscriptWrap, { backgroundColor: voiceInputIssue ? inputBackground : colors.surface, borderColor: colors.inputBorder }, !largeText && styles.voiceTranscriptWrapFlat]}
            >
              <View style={styles.voiceTranscriptHeader}>
                <View style={styles.voiceTranscriptHeading}>
                  <Text style={[styles.voiceTranscriptLabel, !largeText && styles.voiceTranscriptLabelFlat, { color: colors.textSecondary }]}>{voiceInputIssue ? "직접 입력" : "말한 내용"}</Text>
                  {voiceTranscriptTruncated && <Text style={[styles.voiceConfidence, styles.truncatedRecognitionText]}>앞 300자만 표시</Text>}
                </View>
                {!voiceInputIssue && <Pressable
                  testID="quick-schedule-voice-action"
                  accessibilityRole="button"
                  accessibilityLabel={isVoiceRecording ? "실시간 음성 인식 중지" : isVoiceFinalizing ? voiceControlTitle : voiceTranscript.trim() || voiceUri ? "음성 다시 인식" : "실시간 음성 인식 시작"}
                  accessibilityState={{ disabled: submitting || isVoiceFinalizing, busy: isVoiceFinalizing }}
                  accessibilityValue={isVoiceRecording ? { text: "녹음 중" } : undefined}
                  onPress={isVoiceRecording ? onStopVoiceRecording : onStartVoiceRecording}
                  disabled={submitting || isVoiceFinalizing}
                  style={({ pressed }) => [styles.voiceAction, {
                    backgroundColor: isVoiceRecording || isVoiceFinalizing ? mediaPanelBackground : mode === "dark" ? "#152440" : "#EAF1FF",
                    opacity: pressed || isVoiceFinalizing ? 0.68 : 1,
                  }]}
                >
                  {!isVoiceRecording && !isVoiceFinalizing && (
                    <Ionicons accessible={false} name="mic-outline" size={17} color={mode === "dark" ? "#B7D3FF" : "#1758C8"} />
                  )}
                  <Text style={[styles.voiceActionLabel, {
                    color: isVoiceRecording || isVoiceFinalizing ? colors.textPrimary : mode === "dark" ? "#B7D3FF" : "#1758C8",
                  }]}>
                    {isVoiceRecording ? "녹음 종료" : voiceControlTitle}
                  </Text>
                </Pressable>}
              </View>
              <TextInput
                ref={inputRef}
                testID="quick-schedule-voice-transcript"
                accessibilityLabel={voiceInputIssue ? "일정 내용 직접 입력" : "실시간 음성 인식 텍스트"}
                editable={!submitting && !isVoiceRecording && !isVoiceFinalizing}
                multiline
                maxLength={QUICK_TEXT_LIMIT}
                value={voiceTranscript}
                onChangeText={onVoiceTranscriptChange}
                placeholder={!isVoiceRecording && !isVoiceFinalizing && !voiceUri ? `예) ${QUICK_TEXT_EXAMPLE}` : undefined}
                placeholderTextColor={largeText ? colors.inputPlaceholder : colors.textSecondary}
                selectionColor={BLUE}
                style={[
                  styles.voiceTranscriptInput,
                  largeText && styles.voiceTranscriptInputLarge,
                  !largeText && styles.voiceTranscriptInputFlat,
                  { color: colors.textPrimary, borderTopColor: colors.inputBorder },
                ]}
              />
            </View>
          </View>
        )}
        </Reanimated.View>
      </ScrollView>

      {(!canSelectPhoto || largeText) && <Pressable
        accessibilityRole="button"
        accessibilityLabel="입력 내용으로 일정 미리보기"
        accessibilityState={{ disabled: !canSubmit, busy: submitting }}
        disabled={!canSubmit}
        onPress={onSubmit}
        style={({ pressed }) => [
          styles.submitButton,
          largeText && styles.submitButtonLarge,
          { opacity: !canSubmit && !showInactiveSubmit ? 0.45 : pressed ? 0.78 : 1 },
          showInactiveSubmit && { backgroundColor: mediaPanelBackground, shadowOpacity: 0 },
        ]}
      >
        {submitting && showSubmitProgress ? (
          <BrandedLoader size="button" variant="schedule" accessibilityLabel="일정을 만들고 있어요" />
        ) : (
          <>
            {largeText && <Ionicons accessible={false} name="calendar-outline" size={17} color={showInactiveSubmit ? colors.textSecondary : "#fff"} />}
            <Text maxFontSizeMultiplier={largeText ? 2.35 : undefined} style={[styles.submitText, showInactiveSubmit && { color: secondaryInk }]}>일정 미리보기</Text>
          </>
        )}
      </Pressable>}
    </View>
  );
}

const styles = createQuickScheduleModalStyles({
  BLUE,
  EXPANDED_CARD_RADIUS,
});
