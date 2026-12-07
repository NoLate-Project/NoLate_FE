import { StyleSheet } from "react-native";
import { AGENDA_TIMELINE } from "./ScheduleAgendaCard.styles";

export const AGENDA_SHEET_CONTENT_TOP = 4;

/** ScheduleAgendaViews 화면의 정적 시각 규칙입니다. 화면 로직과 독립적으로 조정할 수 있도록 분리했습니다. */
const styles = StyleSheet.create({
    agendaPanelSurface: {
        flex: 1,
        minHeight: 0,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopLeftRadius: 18,
        borderTopRightRadius: 18,
        overflow: "hidden",
    },
    calendarSheetSurface: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    sheetHeader: {
        alignItems: "center",
        justifyContent: "flex-start",
        paddingTop: 8,
        gap: 8,
    },
    sheetDateRow: {
        alignSelf: "stretch",
        justifyContent: "space-between",
        minHeight: 40,
        paddingHorizontal: 16,
    },
    sheetScheduleContent: {
        paddingTop: AGENDA_SHEET_CONTENT_TOP,
    },
    expandedAgendaContent: { flexGrow: 1 },
    expandedAgendaFooter: { marginTop: "auto" },
    nowRow: { flexDirection: "row", alignItems: "center", gap: AGENDA_TIMELINE.gap, minHeight: 28 },
    nowPinned: { marginHorizontal: 16, marginTop: AGENDA_SHEET_CONTENT_TOP },
    sheetScheduleAfterClock: { paddingTop: 0 },
    nowTimeColumn: { width: AGENDA_TIMELINE.timeWidth, flexDirection: "row", alignItems: "center", gap: 4 },
    nowClockClip: { flex: 1, overflow: "hidden" },
    nowTime: { fontVariant: ["tabular-nums"], fontSize: 12, lineHeight: 18, fontWeight: "700" },
    nowRail: { width: AGENDA_TIMELINE.dotSize, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
    nowConnector: { position: "absolute", width: 1 },
    nowDot: { width: 8, height: 8, borderRadius: 4 },
    nowLine: { flex: 1, height: 1, opacity: 0.64 },
    nowMovingRow: { zIndex: 1 },
    sheetWeekday: {
        fontSize: 13,
        lineHeight: 18,
    },
    sheetCount: {
        fontSize: 12,
        lineHeight: 18,
        fontWeight: "500",
    },
    panelGestureHandle: {
        flexShrink: 0,
    },
    panelHandleHitArea: {
        width: "100%",
        height: 28,
        alignItems: "center",
        justifyContent: "center",
    },
    panelHandle: {
        width: 32,
        height: 4,
        borderRadius: 2,
    },
    panelHandleDark: {
        backgroundColor: "rgba(235,235,245,0.28)",
    },
    panelHandleLight: {
        backgroundColor: "rgba(60,60,67,0.24)",
    },
    scroll: {
        flex: 1,
        minHeight: 0,
    },
    dayMotionViewport: {
        flex: 1,
        minHeight: 0,
        overflow: "hidden",
    },
    dayMotionLayer: {
        ...StyleSheet.absoluteFillObject,
    },
    floatingBarContentEnd: {
        paddingBottom: 24,
    },
    selectedDayContent: {
        paddingHorizontal: 16,
        paddingTop: 10,
        gap: 10,
    },
    selectedDayHeading: {
        minHeight: 32,
        paddingHorizontal: 18,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
    },
    selectedDayGroup: {
        overflow: "hidden",
    },
    selectedDayCardList: {
        gap: 8,
    },
    sheetEventDivider: {
        height: StyleSheet.hairlineWidth,
    },
    selectedDaySectionDivider: {
        height: StyleSheet.hairlineWidth,
        marginVertical: 4,
    },
    selectedDayGroupDivider: {
        height: StyleSheet.hairlineWidth,
        marginLeft: 85,
        marginRight: 14,
    },
    agendaFilterBar: {
        minHeight: 48,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    agendaFilterNotice: {
        fontSize: 13,
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    agendaFilterPill: {
        minWidth: 90,
        maxWidth: "100%",
        minHeight: 32,
        paddingHorizontal: 11,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: 15,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
    },
    agendaFilterPillDark: {
        backgroundColor: "rgba(255,255,255,0.055)",
    },
    agendaFilterPillLight: {
        backgroundColor: "rgba(0,0,0,0.035)",
    },
    agendaFilterText: {
        flexShrink: 1,
        fontSize: 13,
        lineHeight: 18,
        fontWeight: "600",
        letterSpacing: 0,
    },
    monthListContent: {
        paddingHorizontal: 16,
        paddingTop: 12,
        gap: 22,
    },
    stickyMonthListContent: { gap: 0 },
    compactMonthListContent: { paddingTop: 4 },
    stickySectionBody: { marginTop: 8 },
    compactSectionBody: { marginTop: 4 },
    stickySectionSpacing: { marginBottom: 22 },
    compactSectionSpacing: { marginBottom: 8 },
    stickySectionHeader: { borderBottomWidth: StyleSheet.hairlineWidth },
    section: {
        gap: 8,
    },
    unpositionedAgenda: {
        opacity: 0,
    },
    entryHighlight: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 6,
    },
    sectionHeader: {
        minHeight: 29,
        paddingHorizontal: 1,
        paddingBottom: 5,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 9,
    },
    sectionHeading: {
        flex: 1,
        minWidth: 0,
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "baseline",
        columnGap: 8,
    },
    sectionTitle: {
        flexShrink: 0,
        fontSize: 17,
        lineHeight: 23,
        fontWeight: "700",
        letterSpacing: 0,
    },
    sectionWeekday: {
        flexShrink: 0,
        fontSize: 11,
        lineHeight: 16,
        fontWeight: "500",
        letterSpacing: 0,
    },
    continuedSelection: {
        flexShrink: 1,
        fontSize: 11,
        lineHeight: 16,
        fontWeight: "600",
    },
    sectionCount: {
        flexShrink: 0,
        fontSize: 11,
        lineHeight: 16,
        fontWeight: "500",
        letterSpacing: 0,
    },
    emptyDayMessage: { fontSize: 14, lineHeight: 21, paddingHorizontal: 8, paddingVertical: 14 },
    emptyState: {
        minHeight: 84,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingHorizontal: 20,
    },
    loadingState: {
        alignItems: "flex-start",
        justifyContent: "flex-start",
        paddingTop: 4,
    },
    emptyText: {
        textAlign: "center",
        fontSize: 13,
        lineHeight: 18,
        fontWeight: "700",
        letterSpacing: 0,
    },
});

export default styles;
