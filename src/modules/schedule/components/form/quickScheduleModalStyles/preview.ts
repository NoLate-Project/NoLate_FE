import { buttonStyles } from "../../../../theme/actions";
import { typography } from "../../../../theme/typography";
import { StyleSheet } from "react-native";

/** preview 영역의 정적 스타일을 생성합니다. */
export function createPreviewStyles() {
    return StyleSheet.create({
        previewStep: {
        flex: 1,
        minHeight: 0,
    },
        previewScroll: {
        flex: 1,
        minHeight: 0,
    },
        previewScrollContent: {
        paddingBottom: 4,
    },
        previewEditHeader: {
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
        previewEditHeading: { fontSize: 14, fontWeight: "700", flexShrink: 1 },
        previewEditDone: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
        previewEditPressed: { opacity: 0.65 },
        previewEditAction: { flexDirection: "row", gap: 8 },
        previewSourceSection: {
        marginHorizontal: 2,
    },
        previewSourceToggle: {
        minHeight: 44,
        paddingHorizontal: 2,
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
    },
        previewSourceLabel: {
        flexShrink: 1,
        fontSize: 14,
        fontWeight: "600",
    },
        previewSourceBody: {
        paddingVertical: 12,
        marginBottom: 6,
    },
        previewSourceValue: {
        fontSize: 13,
        lineHeight: 19,
    },
        previewTitleRow: {
        minHeight: 54,
        justifyContent: "center",
    },
        previewTitleValueRow: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flexWrap: "nowrap",
    },
        previewTitleMetaRow: {
        paddingTop: 8,
        flexDirection: "row",
        alignItems: "center",
    },
        previewTitleControlRow: {
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
        previewTitleControlRowLarge: { flexDirection: "column", alignItems: "stretch", paddingVertical: 5 },
        previewTitleAction: {
        flex: 1,
        minWidth: 0,
        minHeight: 44,
        justifyContent: "center",
    },
        previewTitleActionLarge: { flex: 0 },
        previewCategoryInlineText: {
        ...typography.control,
        flexShrink: 1,
    },
        previewTitleValue: {
        ...typography.eventTitle,
        flex: 1,
        minWidth: 0,
    },
        previewTitleValueLarge: { lineHeight: undefined },
        previewInfoRow: {
        minHeight: 54,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 12,
    },
        previewInfoCopy: { flex: 1, minWidth: 0, gap: 4 },
        previewRouteMode: typography.label,
        optionalLabel: { ...typography.value, minWidth: 64 },
        optionalStack: { flexDirection: "column", alignItems: "stretch", gap: 4 },
        previewInfoValueRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 6,
    },
        previewInfoValue: {
        ...typography.value,
        flexShrink: 1,
    },
        previewRouteReset: { paddingTop: 4 },
        previewRouteResetText: {
        fontSize: 12,
    },
        previewRouteResetAction: {
        alignSelf: "flex-start",
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
        previewRouteResetActionText: {
        flexShrink: 1,
        fontSize: 13,
        fontWeight: "700",
    },
        previewMemo: { minHeight: 88, paddingVertical: 16, gap: 8 },
        previewMemoHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
        previewMemoLabel: { ...typography.label, flex: 1 },
        previewMemoValue: typography.body,
        previewOptionalItem: {
        width: "100%",
        minWidth: 0,
        minHeight: 52,
        paddingVertical: 6,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
    },
        previewOptionalValueRow: {
        flexShrink: 1,
        justifyContent: "flex-end",
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
    },
        previewOptionalValue: {
        fontSize: 14,
        lineHeight: 19,
        fontWeight: "600",
        flexShrink: 1,
    },
        warningBadge: {
        borderRadius: 7,
        paddingHorizontal: 6,
        paddingVertical: 2.5,
    },
        warningBadgeText: {
        fontSize: 12,
        fontWeight: "600",
    },
        previewSaveError: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        fontSize: 13,
        lineHeight: 18,
        fontWeight: "600",
    },
        previewButtons: {
        paddingTop: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
        previewButtonsLarge: { flexDirection: "column", alignItems: "stretch", flexShrink: 0 },
        previewButtonLarge: { flex: 0, paddingVertical: 8, paddingHorizontal: 10 },
        secondaryButton: {
            flex: 1,
            minHeight: buttonStyles.primary.minHeight,
            borderRadius: buttonStyles.primary.borderRadius,
            borderWidth: 1,
            alignItems: "center",
            justifyContent: "center",
        },
        secondaryButtonText: typography.action,
        primaryButton: { ...buttonStyles.primary, flex: 1.22 },
        primaryButtonText: buttonStyles.primaryText,
    });
}
