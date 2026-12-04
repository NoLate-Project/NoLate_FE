import { StyleSheet } from "react-native";

import type { QuickScheduleModalStylesOptions } from "../QuickScheduleModal.styles";

/** voice 영역의 정적 스타일을 생성합니다. */
export function createVoiceStyles(options: QuickScheduleModalStylesOptions) {
    const {
        BLUE,
    } = options;
    return StyleSheet.create({
        voicePanelFlat: { minHeight: 0, borderWidth: 0, borderRadius: 0, paddingHorizontal: 0, paddingVertical: 0, backgroundColor: "transparent" },
        voiceRecordControlFlat: { minHeight: 135, paddingTop: 12, paddingBottom: 10 },
        voiceTranscriptWrapFlat: {
            borderWidth: StyleSheet.hairlineWidth,
            borderRadius: 14,
            paddingHorizontal: 12,
            paddingTop: 6,
            paddingBottom: 0,
        },
        voiceTranscriptLabelFlat: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
        voiceTranscriptInputFlat: {
            minHeight: 110,
            maxHeight: 170,
            marginTop: 6,
            paddingTop: 12,
            paddingBottom: 12,
            borderTopWidth: StyleSheet.hairlineWidth,
        },
        voicePanel: {
        minHeight: 322,
        borderRadius: 15,
        borderWidth: 1,
        paddingHorizontal: 13,
        paddingVertical: 13,
        marginBottom: 14,
        overflow: "hidden",
    },
        voiceRecordControl: {
        width: "100%",
        alignItems: "center",
    },
        voicePermissionPanel: {
            minHeight: 0,
        },
        voicePermissionNotice: {
            gap: 4,
        },
        voicePermissionCopy: {
            textAlign: "left",
        },
        voiceSettingsButton: {
            alignSelf: "flex-start",
            minHeight: 44,
            justifyContent: "center",
            paddingHorizontal: 16,
            marginTop: 4,
            borderRadius: 12,
            borderWidth: StyleSheet.hairlineWidth,
        },
        voiceSettingsText: {
            color: BLUE,
            fontSize: 13,
            fontWeight: "700",
        },
        voiceOrbWrap: {
        alignSelf: "stretch",
        height: 92,
        alignItems: "center",
        justifyContent: "center",
    },
        voiceRingFrame: {
        width: 86,
        height: 86,
        alignItems: "center",
        justifyContent: "center",
    },
        voiceIdleRing: {
        width: 46,
        height: 46,
        borderRadius: 23,
        borderWidth: 2,
    },
        voiceAction: {
        minHeight: 44,
        maxWidth: "100%",
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
        voiceActionLabel: {
        fontSize: 14,
        fontWeight: "700",
        textAlign: "center",
        flexShrink: 1,
    },
        voiceTitle: {
        fontSize: 16,
        lineHeight: 21,
        fontWeight: "800",
        textAlign: "center",
    },
        voiceMeta: {
        marginTop: 3,
        fontSize: 12,
        lineHeight: 17,
        fontWeight: "500",
        textAlign: "center",
    },
        voiceTranscriptWrap: {
        minHeight: 96,
        marginTop: 10,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingTop: 9,
        paddingBottom: 8,
    },
        voiceTranscriptHeader: {
        minHeight: 18,
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
        voiceTranscriptHeading: {
        flexShrink: 1,
        gap: 2,
    },
        voiceTranscriptLabel: {
        fontSize: 11,
        lineHeight: 15,
        fontWeight: "800",
    },
        voiceConfidence: {
        fontSize: 11,
        lineHeight: 15,
        fontWeight: "700",
    },
        voiceTranscriptInput: {
        minHeight: 50,
        maxHeight: 70,
        padding: 0,
        marginTop: 3,
        fontSize: 14,
        lineHeight: 20,
        fontWeight: "400",
        textAlignVertical: "top",
    },
        voiceTranscriptInputLarge: { minHeight: 84, maxHeight: 160, lineHeight: undefined },
        centerFlow: {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 8,
            gap: 24,
        },
        flowHeadline: {
            fontSize: 17,
            lineHeight: 23,
            fontWeight: "900",
            textAlign: "center",
        },
    });
}
