import { typography } from "../../../../theme/typography";
import { buttonStyles } from "../../../../theme/actions";
import { StyleSheet } from "react-native";

import type { QuickScheduleModalStylesOptions } from "../QuickScheduleModal.styles";

/** photo 영역의 정적 스타일을 생성합니다. */
export function createPhotoStyles(options: QuickScheduleModalStylesOptions) {
    const {
        BLUE,
    } = options;
    return StyleSheet.create({
        photoModeContent: {
        marginBottom: 14,
    },
        photoPreviewButton: {
        height: 154,
        backgroundColor: "#101620",
        borderRadius: 18,
        borderWidth: 1,
        overflow: "hidden",
    },
        photoPreviewRecovery: {
        height: 78,
    },
        photoImageStage: {
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1,
    },
        photoScanFrame: {
        alignSelf: "center",
        backgroundColor: "#070B13",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: "rgba(255,255,255,0.16)",
    },
        photoScanFrameRecovery: {
        maxHeight: 76,
    },
        photoImage: {
        width: "100%",
        height: "100%",
    },
    photoEmptyAction: {
        ...buttonStyles.primary,
        paddingHorizontal: 16,
        paddingVertical: 12,
        flexDirection: "row",
        gap: 8,
    },
        photoEmptyActionText: buttonStyles.primaryText,
        photoActionsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 2,
        gap: 8,
    },
        photoChangeButton: {
        flexDirection: "row",
        alignItems: "center",
        minHeight: 44,
        flexShrink: 1,
        gap: 8,
        paddingHorizontal: 4,
    },
        photoChangeButtonText: {
        ...typography.smallControl,
        flexShrink: 1,
    },
        photoRemoveButton: {
        width: 44,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
    },
        photoTranscriptWrap: {
        minHeight: 128,
        marginTop: 12,
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 13,
        paddingTop: 12,
        paddingBottom: 12,
    },
        photoTranscriptPending: {
        minHeight: 52,
        justifyContent: "center",
    },
        photoTranscriptHeader: {
        minHeight: 38,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
        photoTranscriptLabel: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: "600",
    },
        truncatedRecognitionText: {
        color: "#F59E0B",
    },
        photoTranscriptInputWrap: {
        gap: 4,
    },
        photoTranscriptInputLabel: {
        fontSize: 10,
        lineHeight: 14,
        fontWeight: "600",
    },
        photoTranscriptInput: {
        ...typography.body,
        minHeight: 54,
        maxHeight: 92,
        padding: 0,
        marginTop: 5,
        textAlignVertical: "top",
    },
        photoTranscriptInputLarge: {
        minHeight: 115,
        maxHeight: 190,
    },
        photoRecognitionErrorWrap: {
        marginTop: 10,
        alignItems: "flex-start",
        justifyContent: "center",
        gap: 4,
        borderRadius: 13,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 11,
        paddingTop: 10,
        paddingBottom: 9,
    },
        photoRecognitionErrorTitle: {
        fontSize: 12,
        lineHeight: 17,
        fontWeight: "600",
    },
        photoRecognitionRetry: {
        minHeight: 44,
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        marginTop: 4,
        paddingHorizontal: 12,
        backgroundColor: "rgba(36,107,254,0.12)",
    },
        photoRecognitionRetryText: {
        color: BLUE,
        fontSize: 12,
        fontWeight: "600",
    },
        lowConfidenceNotice: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 5,
        marginTop: 5,
        paddingTop: 7,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: "rgba(245,158,11,0.32)",
    },
        lowConfidenceNoticeText: {
        flex: 1,
        color: "#D97706",
        fontSize: 11,
        lineHeight: 16,
        fontWeight: "700",
    },
    });
}
