import { StyleSheet } from 'react-native';

import type { ScheduleDetailStylesOptions } from '../schedule-detail.styles';

/** improved 영역의 정적 스타일을 생성합니다. */
export function createImprovedStyles(options: ScheduleDetailStylesOptions) {
  const { IMPROVED_COMPACT_SHEET_CONTENT_HEIGHT, SHEET_HANDLE_HEIGHT } =
    options;
  return StyleSheet.create({
    compactSummaryScroll: { flex: 1 },
    improvedCompactSummary: {
      minHeight: IMPROVED_COMPACT_SHEET_CONTENT_HEIGHT - SHEET_HANDLE_HEIGHT,
      paddingHorizontal: 1,
    },
    improvedRouteIdentityCompact: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    improvedRouteIdentityCompactLarge: {
      flexDirection: 'column',
      alignItems: 'stretch',
      paddingBottom: 8,
    },
    improvedRouteIdentityMain: {
      flex: 1,
      minWidth: 0,
      minHeight: 38,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    improvedRouteIdentityMainLarge: {
      flex: 0,
      minHeight: 44,
    },
    improvedRouteIdentityExpanded: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    improvedExpandedIdentityRow: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    improvedRouteIdentityTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '800',
      letterSpacing: 0,
    },
    improvedRouteIdentityExpandedLarge: {
      flexWrap: 'wrap',
    },
    improvedRouteIdentityMeta: {
      flexShrink: 0,
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '600',
      letterSpacing: 0,
    },
    improvedCompactBody: {
      flex: 1,
      minHeight: 120,
      paddingBottom: 8,
    },
    improvedCompactTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    improvedCompactTopRowLarge: {
      flexDirection: 'column',
      alignItems: 'stretch',
      gap: 6,
    },
    improvedCompactTimeCopy: {
      flex: 1,
      minWidth: 0,
    },
    improvedDepartureEyebrow: {
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '800',
      letterSpacing: 0,
    },
    improvedDepartureEyebrowLarge: {
      lineHeight: undefined,
    },
    improvedDepartureTimeRow: {
      minWidth: 0,
      marginTop: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    improvedDepartureTimeRowLarge: {
      flexWrap: 'wrap',
      rowGap: 4,
    },
    improvedCompactDepartureTime: {
      flexShrink: 1,
      minWidth: 0,
      fontSize: 25,
      lineHeight: 31,
      fontWeight: '900',
      letterSpacing: -0.5,
      fontVariant: ['tabular-nums'],
    },
    improvedCompactDepartureTimeLarge: {
      flexShrink: 0,
      lineHeight: undefined,
    },
    expandedDepartureContext: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      columnGap: 10,
      rowGap: 2,
    },
    expandedDepartureHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: 12,
      paddingBottom: 4,
    },
    expandedDepartureHeaderLarge: {
      flexDirection: 'column',
      alignItems: 'stretch',
      rowGap: 8,
    },
    expandedDepartureHeaderCopy: {
      flex: 1,
      minWidth: 0,
    },
    expandedRouteFactsFooter: {
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingTop: 6,
      paddingBottom: 12,
    },
    manualDepartureRow: {
      alignSelf: 'flex-start',
      maxWidth: '100%',
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 7,
    },
    manualDepartureText: {
      flexShrink: 1,
      fontSize: 14,
      fontWeight: '700',
    },
    expandedDepartureTime: {
      flexShrink: 1,
      fontSize: 16,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    improvedDepartureDateText: {
        flexShrink: 1,
        fontSize: 13,
        fontWeight: '600',
    },
    improvedRemainingChip: {
      minHeight: 25,
      paddingHorizontal: 9,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    improvedRemainingChipText: {
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '800',
      letterSpacing: 0,
    },
    improvedRemainingChipTextLarge: {
      lineHeight: undefined,
      paddingVertical: 3,
    },
    improvedArrivalSummary: {
      marginTop: 4,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: '600',
      letterSpacing: 0,
    },
    improvedCompactFacts: {
      marginTop: 8,
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '600',
      letterSpacing: 0,
    },
    effectiveRouteCompactNotice: {
      minWidth: 0,
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    effectiveRouteCompactNoticeText: {
      flex: 1,
      minWidth: 0,
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '800',
      letterSpacing: 0,
    },
    improvedExpandedHero: {
      paddingBottom: 6,
    },
    sheetDepartureAction: {
      alignSelf: 'flex-end',
      maxWidth: '100%',
      minWidth: 122,
      minHeight: 44,
      paddingHorizontal: 14,
      paddingVertical: 7,
      marginBottom: 8,
      borderRadius: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    sheetDepartureActionLarge: {
      alignSelf: 'stretch',
    },
    transitDepartureActions: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexShrink: 1, gap: 2,
    },
    transitSettingsButton: {
      minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    },
    transitStartButton: { minWidth: 0, marginBottom: 0, flexShrink: 1, alignSelf: 'center' },
    sheetDepartureActionInline: {
      alignSelf: 'center',
      marginBottom: 0,
      maxWidth: '48%',
    },
    sheetDepartureActionText: {
      flexShrink: 1,
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
    },
    sheetRouteSaveFeedback: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    sheetRouteSaveFeedbackStack: {
      flexDirection: 'column',
      alignItems: 'stretch',
      gap: 0,
    },
    sheetRouteSaveFeedbackMessage: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      gap: 8,
    },
    sheetRouteSaveFeedbackIcon: {
      width: 22,
      height: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetRouteSaveFeedbackText: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: '600',
    },
    sheetRouteRetry: {
      minHeight: 44,
      minWidth: 44,
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    sheetRouteRetryStack: {
      alignSelf: 'flex-start',
      marginLeft: 24,
    },
    improvedRouteFacts: {
      marginTop: 13,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    improvedRouteFactsLarge: {
      flexWrap: 'wrap',
      columnGap: 8,
      rowGap: 6,
    },
    improvedRouteFactDivider: {
      width: 1,
      height: 11,
    },
    improvedRouteFactText: {
      fontSize: 11,
      lineHeight: 15,
      fontWeight: '700',
      letterSpacing: 0,
    },
    improvedRouteFactTextLarge: {
      maxWidth: '100%',
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    effectiveRouteCard: {
      marginTop: 10,
      marginBottom: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: 16,
      paddingHorizontal: 13,
      paddingVertical: 12,
    },
    effectiveRouteCardDark: {
      backgroundColor: 'rgba(41,121,255,0.12)',
      borderColor: 'rgba(120,180,255,0.28)',
    },
    effectiveRouteCardLight: {
      backgroundColor: 'rgba(41,121,255,0.07)',
      borderColor: 'rgba(41,121,255,0.20)',
    },
    effectiveRouteCardHeader: {
      minWidth: 0,
      gap: 4,
    },
    effectiveRouteCardTitleRow: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    effectiveRouteCardIcon: {
      width: 28,
      height: 28,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    effectiveRouteCardIconDark: {
      backgroundColor: 'rgba(41,121,255,0.22)',
    },
    effectiveRouteCardIconLight: {
      backgroundColor: 'rgba(41,121,255,0.12)',
    },
    effectiveRouteCardTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: '900',
      letterSpacing: -0.1,
    },
    effectiveRouteCardSummary: {
      flexShrink: 1,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '800',
      letterSpacing: 0,
    },
    forecastLeg: {
      marginTop: 8,
      fontSize: 13,
      lineHeight: 20,
    },
  });
}
