import { actions } from "../../theme/actions";
import { typography } from "../../theme/typography";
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
    errorTitle: { fontSize: 16, fontWeight: "700" },
    errorActions: { flexDirection: "row", gap: 16, marginTop: 16 },
    errorActionText: { fontWeight: "700" },
    editBody: {
        flex: 1,
    },
    topHeader: {
        paddingHorizontal: 20,
        zIndex: 2,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingBottom: 36,
    },
    pageContent: {
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
    },
    formPageContent: {
        paddingTop: 16,
    },
    panel: { paddingHorizontal: 20, borderRadius: 16 },
    titleWithVenue: { minHeight: 52 },
    titleTextWithVenue: { paddingTop: 16, paddingBottom: 3 },
    venue: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, marginBottom: 3 },
    venueText: { ...typography.body, flex: 1, minHeight: 44, padding: 0, paddingVertical: 8 },
    departure: { paddingTop: 18, gap: 5 },
    departureLabels: { flexDirection: "row", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
    departureLabel: typography.control,
    transport: typography.label,
    departureTime: { fontSize: 28, lineHeight: 36, fontWeight: "700", letterSpacing: -0.55, fontVariant: ["tabular-nums"] },
    memoGroup: {
        paddingTop: 16,
        paddingBottom: 4,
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
        ...typography.navigation,
        flex: 1,
        minWidth: 0,
        textAlign: "center",
    },
    navigationSaveButton: {
        width: 44,
        minHeight: 44,
        marginRight: -12,
        alignItems: "center",
        justifyContent: "center",
    },
    navigationSaveTextDark: { color: actions.dark.accent },
    navigationSaveText: {
        ...typography.action,
        color: actions.light.accent,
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
    label: { ...typography.label, marginBottom: 4 },
    pickerMonthTitle: {
        fontSize: 16,
        fontWeight: "700",
    },
    fieldFocused: { borderBottomWidth: 1 },
    input: {
        borderBottomWidth: 0,
        backgroundColor: "transparent", paddingHorizontal: 0, paddingTop: 4, paddingBottom: 8,
    },
    notesInput: {
        ...typography.body,
        minHeight: 48,
        textAlignVertical: "top",
    },
    titleInputWrap: {
        minHeight: 65,
        borderBottomWidth: 0,
        backgroundColor: "transparent",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    titleInput: {
        ...typography.pageTitle,
        letterSpacing: -0.5,
        flex: 1,
        minWidth: 0,
        maxHeight: 212,
        paddingVertical: 14,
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
        textAlignVertical: "top",
    },
    categoryInlineChip: {
        flex: 1.05,
        marginLeft: 12,
        minHeight: 44,
        paddingHorizontal: 0,
        paddingVertical: 5,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    categoryInlineDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    categoryInlineChipLarge: {
        alignSelf: "stretch",
        flex: 0,
        marginLeft: 0,
        minHeight: 48,
        maxWidth: "100%",
        paddingVertical: 7,
    },
    assignmentLabel: { ...typography.label, marginRight: 2 },
    stackedLabel: { marginRight: "auto" },
    categoryInlineText: {
        ...typography.value,
        fontSize: 16, letterSpacing: -0.3,
        flexShrink: 1,
    },
    categoryInlineChevron: {
        width: 13,
        height: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    pickerContainer: {
        overflow: "hidden",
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
