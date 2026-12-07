import { StyleSheet } from "react-native";

/** ScheduleEditScreen 화면의 정적 시각 규칙입니다. 화면 로직과 독립적으로 조정할 수 있도록 분리했습니다. */
const styles = StyleSheet.create({
    editRoot: {
        flex: 1,
    },
    editLoadingRoot: {
        flex: 1,
    },
    editErrorRoot: {
        flex: 1,
        padding: 20,
    },
    editBody: {
        flex: 1,
    },
    topHeader: {
        paddingHorizontal: 20,
        borderBottomWidth: StyleSheet.hairlineWidth,
        zIndex: 2,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 36,
    },
    pageContent: {
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
    },
    formPageContent: {
        paddingTop: 6,
    },
    categoryDismissLayer: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 1,
    },
    categorySection: {
        position: "relative",
        zIndex: 2,
    },
    navigationHeader: {
        minHeight: 44,
        flexDirection: "row",
        alignItems: "center",
    },
    navigationBackButton: {
        width: 44,
        height: 44,
        marginLeft: -12,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    navigationTitle: {
        flex: 1,
        minWidth: 0,
        fontSize: 18,
        lineHeight: 24,
        fontWeight: "700",
        textAlign: "center",
    },
    navigationSaveButton: {
        width: 44,
        minHeight: 44,
        marginRight: -12,
        alignItems: "center",
        justifyContent: "center",
    },
    navigationSaveTextDark: { color: "#9FC8FF" },
    navigationSaveText: {
        color: "#185ACC",
        fontSize: 15,
        lineHeight: 20,
        fontWeight: "700",
    },
    navigationSaveButtonLarge: {
        width: "auto",
        height: "auto",
        minWidth: 68,
        maxWidth: "36%",
        minHeight: 44,
        paddingHorizontal: 8,
        paddingVertical: 5,
    },
    navigationTitleLarge: {
        lineHeight: undefined,
        textAlign: "left",
    },
    navigationSaveTextLarge: {
        lineHeight: undefined,
        textAlign: "right",
    },
    label:        { marginBottom: 6, fontSize: 14, lineHeight: 17, fontWeight: "600" },
    pickerMonthTitle: {
        fontSize: 16,
        fontWeight: "700",
    },
    input: {
        borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 12, marginBottom: 14,
    },
    notesInput: {
        minHeight: 76,
        fontSize: 15,
        lineHeight: 21,
        fontWeight: "400",
        textAlignVertical: "top",
    },
    titleInputWrap: {
        minHeight: 56,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 14,
        paddingLeft: 12,
        paddingRight: 8,
        marginBottom: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    titleInput: {
        flex: 1,
        minWidth: 0,
        paddingVertical: 12,
        fontSize: 19,
        lineHeight: 25,
        fontWeight: "700",
    },
    titleInputWrapLarge: {
        paddingHorizontal: 0,
        flexDirection: "column",
        alignItems: "stretch",
    },
    titleInputLarge: {
        flex: 0,
        minHeight: 52,
        maxHeight: 212,
        paddingHorizontal: 12,
        borderRadius: 14,
        textAlignVertical: "top",
    },
    categoryInlineChip: {
        maxWidth: 128,
        minHeight: 34,
        borderWidth: 1,
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 5,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    categoryInlineDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    categoryInlineChipLarge: {
        alignSelf: "flex-start",
        minHeight: 44,
        maxWidth: "100%",
        paddingHorizontal: 12,
        paddingVertical: 7,
    },
    categoryInlineText: {
        flexShrink: 1,
        fontSize: 12,
        fontWeight: "600",
    },
    categoryInlineChevron: {
        width: 13,
        height: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    pickerContainer: {
        borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden",
    },
    deleteAction: {
        minHeight: 48,
        marginTop: 2,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
    },
    deleteActionText: {
        color: "#D9393E",
        fontSize: 14,
        fontWeight: "700",
    },
});

export default styles;
