import { StyleSheet } from 'react-native';
import { SCHEDULE_ICON_SIZES } from '../shared/ScheduleIcon';

export const AGENDA_TIMELINE = { timeWidth: 72, gap: 8, dotSize: 7 } as const;
export const AGENDA_DEPARTURE_COLUMN_WIDTH = 112;
const dailyCategoryDotSize = AGENDA_TIMELINE.dotSize;
const dailyCategoryDotTop = 19;
const dailyCategoryDotCenter = dailyCategoryDotTop + dailyCategoryDotSize / 2;
const metadataIconGap = 4;
const metadataLineHeight = 18;

const styles = StyleSheet.create({
  swipeContainer: { borderRadius: 16 },
  swipeContainerGroupRow: { borderRadius: 0 },
  dailySwipeContainer: { borderRadius: 12 },
  card: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    overflow: 'hidden',
  },
  groupRow: { borderWidth: 0, borderRadius: 0 },
  dailyRow: {
    minHeight: 48,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
    columnGap: AGENDA_TIMELINE.gap,
  },
  sheetEventRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    columnGap: 8,
  },
  sheetEventContent: {
    minHeight: 64,
  },
  sheetEventMain: {
    flex: 1,
  },
  sheetEventDetails: {
    justifyContent: 'flex-start',
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 12,
    paddingBottom: 8,
    overflow: 'hidden',
  },
  sheetRouteAction: {
    alignSelf: 'flex-start',
    alignItems: 'flex-end',
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 64,
    marginTop: 2,
  },
  sheetRouteActionText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  categoryRail: {
    width: 3,
    flexShrink: 0,
    marginLeft: 0,
    marginVertical: 14,
    borderRadius: 2,
  },
  dailyCategoryDot: {
    width: dailyCategoryDotSize,
    height: dailyCategoryDotSize,
    borderRadius: 4,
    marginTop: dailyCategoryDotTop,
    marginBottom: 0,
  },
  sheetTimelineMarker: {
    width: dailyCategoryDotSize,
    flexShrink: 0,
  },
  sheetTimelineConnector: {
    position: 'absolute',
    left: (dailyCategoryDotSize - 1) / 2,
    width: 1,
    top: dailyCategoryDotCenter,
    bottom: 0,
  },
  sheetTimelineFromPreviousRow: { top: 0 },
  sheetTimelineEndsAtDot: { bottom: undefined, height: dailyCategoryDotCenter },
  content: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    paddingVertical: 12,
    paddingLeft: 10,
    paddingRight: 4,
    gap: 4,
  },
  dailyContent: {
    minHeight: 48,
    justifyContent: 'flex-start',
    padding: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  titleRow: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  context: { gap: 4 },
  sheetTravelContext: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'flex-start',
    columnGap: 8,
  },
  sheetTravelContextWithLocation: { paddingStart: SCHEDULE_ICON_SIZES.metadata + metadataIconGap },
  sheetLocationIcon: { position: 'absolute', start: 0, top: 0, height: metadataLineHeight, justifyContent: 'center' },
  sheetLocation: { maxWidth: '100%', flexShrink: 1 },
  sheetTravelMetadata: { marginStart: 'auto', maxWidth: '100%', flexShrink: 0 },
  sheetMetadataText: { flex: 0, flexShrink: 1 },
  metadataRow: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: metadataIconGap,
  },
  metadataText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    lineHeight: metadataLineHeight,
    fontWeight: '500',
  },
  departureText: { fontWeight: '600' },
  departureTime: { fontVariant: ['tabular-nums'] },
  routeSetupActionText: { flex: 0 },
  routeSetupAction: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
    rowGap: 4,
  },
  badgeText: { fontSize: 11, lineHeight: 16, fontWeight: '500' },
  timeColumn: {
    width: 85,
    flexShrink: 0,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    paddingTop: 13,
    paddingBottom: 12,
    paddingLeft: 8,
    paddingRight: 6,
    gap: 2,
  },
  datedTimeColumn: { width: 126 },
  dailyTimeColumn: { width: AGENDA_TIMELINE.timeWidth, paddingLeft: 0, paddingRight: 0, paddingTop: 12 },
  fullWidthTime: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: 12,
    rowGap: 2,
  },
  timePrimary: {
    width: '100%',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  timeSecondary: {
    width: '100%',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
  inlineTimeLabel: {
    width: 'auto',
    maxWidth: '100%',
    textAlign: 'left',
  },
  chevronColumn: {
    width: 28,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default styles;
