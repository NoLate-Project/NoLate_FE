import { getScheduleAlertModeLabel } from "../../scheduleAlertMode";
import { scheduleSummaryDay, scheduleSummaryHours } from "../../scheduleFormDate";
import {
  isQuickScheduleRouteReady as canUseRouteNotification,
  type QuickSchedulePreviewDraft as PreviewDraft,
  type QuickSchedulePreviewField as PreviewField,
} from "../../quickScheduleDraft";
import {
  FIELD_LABEL,
  LOW_RECOGNITION_CONFIDENCE,
  PHOTO_PREVIEW_STAGE_HEIGHT,
  dateFromDraftTime,
  dateFromYmd,
  formatKoreanDate,
  formatKoreanTime,
  resolvePhotoPreviewAspectRatio,
  toHm,
  toYmd,
  type FlowStep,
  type InputMode,
} from "./quickScheduleModalModel";

type QuickSchedulePresentationOptions = {
  cardWidth: number;
  editingField: PreviewField | null;
  flowStep: FlowStep;
  inputMode: InputMode;
  isDark: boolean;
  isPhotoRecognizing: boolean;
  isVoiceFinalizing: boolean;
  isVoiceRecording: boolean;
  photoRecognitionConfidence?: number;
  photoTranscript: string;
  selectedPhoto?: { uri?: string; width?: number; height?: number } | null;
  submitting: boolean;
  text: string;
  voiceStatusMessage: string;
  voiceTranscript: string;
  voiceUri: string | null;
};

/** 빠른 일정 입력·사진·음성·헤더에 필요한 표시 전용 값을 한 번에 계산한다. */
export function buildQuickSchedulePresentation({
  cardWidth,
  editingField,
  flowStep,
  inputMode,
  isDark,
  isPhotoRecognizing,
  isVoiceFinalizing,
  isVoiceRecording,
  photoRecognitionConfidence,
  photoTranscript,
  selectedPhoto,
  submitting,
  text,
  voiceStatusMessage,
  voiceTranscript,
  voiceUri,
}: QuickSchedulePresentationOptions) {
  const hasVoiceInput = Boolean(voiceTranscript.trim() || voiceUri);
  const voiceControlTitle = isVoiceFinalizing
    ? "음성을 확인하고 있어요"
    : hasVoiceInput
      ? "다시 말하기"
      : "말하기 시작";
  const voiceControlMeta = voiceStatusMessage || (hasVoiceInput ? "" : "예) 내일 오후 3시 서울역에서 회의");
  const selectedPhotoAspectRatio =
    selectedPhoto?.width && selectedPhoto.height
      ? selectedPhoto.width / selectedPhoto.height
      : 1;
  const photoPreviewAspectRatio = resolvePhotoPreviewAspectRatio(
    selectedPhotoAspectRatio,
  );
  const photoPreviewContentWidth = cardWidth - 46;
  const photoScanFrameStyle = {
    width: Math.min(
      photoPreviewContentWidth,
      PHOTO_PREVIEW_STAGE_HEIGHT * photoPreviewAspectRatio,
    ),
    height: Math.min(
      PHOTO_PREVIEW_STAGE_HEIGHT,
      photoPreviewContentWidth / photoPreviewAspectRatio,
    ),
  };
  const photoNeedsReview =
    !isPhotoRecognizing &&
    photoRecognitionConfidence !== undefined &&
    photoRecognitionConfidence < LOW_RECOGNITION_CONFIDENCE;
  const canSubmit =
    (inputMode === "text"
      ? text.trim().length > 0
      : inputMode === "photo"
        ? Boolean(selectedPhoto?.uri && photoTranscript.trim())
        : Boolean(voiceTranscript.trim() || voiceUri)) &&
    !submitting &&
    !isVoiceRecording &&
    !isVoiceFinalizing &&
    (inputMode !== "photo" || !isPhotoRecognizing);
  const flowTitle =
    flowStep === "input"
      ? "빠른 일정"
      : flowStep === "saving"
        ? "일정 저장 중"
        : flowStep === "saved"
          ? "일정 저장 완료"
          : flowStep === "edit" && editingField
            ? editingField === "location"
              ? "장소 수정"
              : editingField === "notification"
                ? "출발 알림"
                : `${FIELD_LABEL[editingField]} 수정`
            : "일정 미리보기";
  const inputModeDescription = inputMode === "photo" ? "안내문이나 초대장에서 날짜·장소를 읽어요." : undefined;

  return {
    canSubmit,
    flowTitle,
    inputModeDescription,
    photoErrorBorder: isDark
      ? "rgba(255,138,132,0.30)"
      : "rgba(217,74,74,0.18)",
    photoErrorSurface: isDark
      ? "rgba(255,69,58,0.13)"
      : "rgba(239,68,68,0.065)",
    photoErrorTitleColor: isDark ? "#FF8A84" : "#B42318",
    photoNeedsReview,
    photoScanFrameStyle,
    previewChevronColor: isDark ? "#AEAEB2" : "#8E8E93",
    previewDividerColor: isDark
      ? "rgba(84,84,88,0.65)"
      : "rgba(60,60,67,0.12)",
    previewIconBackground: isDark
      ? "rgba(36,107,254,0.14)"
      : "rgba(36,107,254,0.09)",
    previewLabelColor: isDark
      ? "rgba(235,235,245,0.60)"
      : "rgba(60,60,67,0.60)",
    successColor: "#22C55E",
    voiceControlMeta,
    voiceControlTitle,
    warningBackground: isDark
      ? "rgba(255,176,32,0.18)"
      : "rgba(255,176,32,0.16)",
    warningTextColor: isDark ? "#FFD27A" : "#A45B00",
  };
}

/** 미리보기 필드의 내부 값을 사용자가 읽는 날짜·시간·알림 문구로 변환한다. */
export function getQuickSchedulePreviewValue(
  draft: PreviewDraft,
  field: PreviewField,
  compact = false,
) {
  switch (field) {
    case "date":
      return compact ? scheduleSummaryDay(dateFromYmd(draft.date)) : formatKoreanDate(draft.date);
    case "time": {
      const startAt = dateFromDraftTime(draft.date, draft.time);
      if (!draft.hasExplicitEndTime) return compact ? scheduleSummaryHours(startAt).start : formatKoreanTime(draft.time);
      const endAt = new Date(startAt.getTime() + draft.durationMinutes * 60_000);
      const endTime = formatKoreanTime(toHm(endAt));
      if (compact && toYmd(startAt) === toYmd(endAt)) {
        const hours = scheduleSummaryHours(startAt, endAt);
        return `${hours.start}–${hours.end}`;
      }
      return toYmd(startAt) === toYmd(endAt)
        ? `${formatKoreanTime(draft.time)} ~ ${endTime}`
        : `${formatKoreanTime(draft.time)} ~ ${formatKoreanDate(
            toYmd(endAt),
          )} ${endTime}`;
    }
    case "notification":
      if (
        !canUseRouteNotification(draft) ||
        draft.notificationLeadMinutes === undefined
      ) {
        return "없음";
      }
      return getScheduleAlertModeLabel(draft.alertMode);
    case "location":
      return draft.location === "장소 미정" ? "미정" : draft.location;
    case "memo":
      return draft.memo === "메모 없음" ? "없음" : draft.memo;
    default:
      return draft.title;
  }
}
