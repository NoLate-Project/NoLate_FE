import type { ScheduleDepartureStatus } from '../../api/schedule';
import type { TravelMode } from './types';
import { getFreshDepartureTiming, isPendingTransitTransfer } from './effectiveTransitRoutePresentation';

/** 저장된 역산값은 유지하되, 운행·시간표 검증이 끝난 ETA처럼 안내하지 않는다. */
export function getTransitEtaTrustPresentation({
  travelMode,
  status,
  isInspectingTravelPlan = false,
  preservingEarlierDeparture = false,
  intercityJourneySelected = false,
  intercityTicketSelected = false,
}: {
  travelMode?: TravelMode | null;
  status?: ScheduleDepartureStatus | null;
  isInspectingTravelPlan?: boolean;
  preservingEarlierDeparture?: boolean;
  intercityJourneySelected?: boolean;
  intercityTicketSelected?: boolean;
}): { departureLabel: string; warning?: string } {
  if (travelMode !== 'TRANSIT') return { departureLabel: '권장 출발' };
  // 다른 참여자의 경로를 볼 때 현재 사용자의 정상 ETA를 빌려 쓰지 않는다.
  const ownStatus = isInspectingTravelPlan ? undefined : status;
  if (intercityTicketSelected) return { departureLabel: '연결 경로 예상 출발', warning: '입력한 운행 시각 · 앞뒤 이동 예상' };
  if (intercityJourneySelected) return { departureLabel: '연결 경로 예상 출발', warning: '운행 시간표 · 앞뒤 이동 예상' };
  if (isPendingTransitTransfer(ownStatus)) return { departureLabel: '기존 출발 안내' };
  if (ownStatus?.plannedJourneyArrivalPrediction) {
    return { departureLabel: '기존 출발 안내', warning: '계획 경로의 잠정 도착 · 실제 탑승 미확인' };
  }
  if (ownStatus?.originReplanDiagnostic) {
    return { departureLabel: '기존 출발 안내', warning: '새 출발지 경로 조회와 기존 계획 여정은 별개예요' };
  }
  const verifiedProvider = ownStatus?.source === 'LIVE_PROVIDER' || ownStatus?.source === 'TIMETABLE_PROVIDER';
  if (verifiedProvider && getFreshDepartureTiming(ownStatus)) {
    return { departureLabel: '권장 출발' };
  }
  if (ownStatus?.failureReason?.startsWith('ETA_SNAPSHOT_EXPIRED:')) {
    return { departureLabel: '기존 출발 안내', warning: '최신 교통 정보를 확인하지 못했어요' };
  }
  const intercityUnverified = ownStatus?.failureReason?.startsWith('TRANSIT_INTERCITY_TIMETABLE_UNAVAILABLE:');
  const unsupported = ownStatus?.failureReason?.startsWith('TRANSIT_ITINERARY_REFRESH_UNSUPPORTED');
  const onTimeUnavailable = ownStatus?.failureReason?.startsWith('TRANSIT_ON_TIME_ARRIVAL_UNAVAILABLE');
  const missedTransfer = ownStatus?.failureReason?.startsWith('TRANSIT_TRANSFER_MISSED');
  const unverifiedTransfer = ownStatus?.failureReason?.startsWith('TRANSIT_TRANSFER_TIMING_UNKNOWN:');
  const arrivalUnavailable = ownStatus?.failureReason?.startsWith('TRANSIT_ARRIVAL_UNAVAILABLE:');
  const arrivalOutOfHorizon = ownStatus?.failureReason?.startsWith('TRANSIT_ARRIVAL_OUT_OF_HORIZON:');
  const notObserved = ownStatus?.failureReason?.startsWith('TRANSIT_TRAIN_NOT_YET_OBSERVED:');
  const sourceStale = ownStatus?.failureReason?.startsWith('TRANSIT_ARRIVAL_SOURCE_STALE:');
  const sourceUnverified = ownStatus?.failureReason?.startsWith('TRANSIT_ARRIVAL_SOURCE_UNVERIFIED:');
  const rateLimited = ownStatus?.failureReason?.startsWith('TRANSIT_ARRIVAL_RATE_LIMITED:');
  const apiTimeout = ownStatus?.failureReason?.startsWith('TRANSIT_ARRIVAL_API_TIMEOUT:');
  const apiError = ownStatus?.failureReason?.startsWith('TRANSIT_ARRIVAL_API_ERROR:');
  const warning = intercityUnverified
      ? '운행 시간표를 확인해 주세요'
      : ownStatus?.failureReason?.startsWith('TRANSIT_JOURNEY_PROVIDER_UNAVAILABLE:')
      ? '저장한 경로의 최신 정보를 확인하지 못했어요'
      : ownStatus?.failureReason?.startsWith('TRANSIT_SELECTED_ROUTE_NOT_FOUND:')
      ? '저장한 경로를 다시 찾지 못했어요'
      : onTimeUnavailable
      ? '현재 확인된 경로로 정시 도착 불가'
      : missedTransfer
      ? '환승 불가 · 경로 재확인 필요'
      : unverifiedTransfer
      ? '환승할 수 있을지 확인하지 못했어요 · 등록한 경로'
      : unsupported
      ? '재조회 미지원 · 경로 재선택 필요'
      : notObserved
      ? '열차의 실시간 도착 정보가 없어요'
      : sourceStale
      ? '새 운행 정보가 아직 없어요 · 등록한 경로'
      : sourceUnverified
      ? '언제 확인한 운행 정보인지 알 수 없어요 · 등록한 경로'
      : rateLimited
      ? '지금은 도착 시간을 더 확인할 수 없어요 · 등록한 경로'
      : apiTimeout
      ? '도착 정보를 받는 데 시간이 걸려요 · 등록한 경로'
      : apiError
      ? '도착 정보를 불러오지 못했어요 · 등록한 경로'
      : arrivalUnavailable
      ? '실시간 도착 정보가 없어요 · 등록한 경로'
      : arrivalOutOfHorizon
      ? '아직 실시간 도착 정보를 볼 수 없어요 · 등록한 경로'
      : undefined;
  return {
    departureLabel: '예상 출발',
    warning: warning && preservingEarlierDeparture && !isInspectingTravelPlan
      ? `출발 시각 안전 유지 · ${warning}` : warning,
  };
}
