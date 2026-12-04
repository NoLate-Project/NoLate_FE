import { Ionicons as ExpoIonicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, LayoutAnimation, View } from 'react-native';

import type { TransitArrivalInfo } from '../../../../api/transitArrivals';
import RouteWalkGlyph from '../../../../ui/RouteWalkGlyph';
import {
  formatRouteDistance,
  formatRouteDurationSeconds,
  type RouteInfo,
  type RouteStep,
  type RouteStepType,
} from '../../routeInfo';
import { getBusArrivalStationIdentifiers, type BusArrivalStationIdentifiers } from '../../transitArrivalIdentifiers';
import { formatTransferBoardingTarget, isIntercityRideKind, isTransitRideKind } from '../../../map/transitModes';
import type { BusBoardingScroll } from './RouteBusBoardingContext';

/** 경로 단계의 제목·아이콘·실시간 도착정보 표시 규칙과 작은 UI 조각을 모읍니다. */
export function Ionicons(props: React.ComponentProps<typeof ExpoIonicons>) {
  return (
    <ExpoIonicons
      {...props}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}

const DISCLOSURE_OPEN_DURATION = 200;
const DISCLOSURE_CLOSE_DURATION = 170;

/** 경로 단계 펼침·접힘에 맞는 LayoutAnimation을 설정해 높이와 투명도 전환을 동기화합니다. */
export function configureRouteStepDisclosureAnimation(expanded: boolean, inlineStops = false) {
  LayoutAnimation.configureNext({
    duration: expanded ? DISCLOSURE_OPEN_DURATION : DISCLOSURE_CLOSE_DURATION,
    create: inlineStops ? undefined : {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
    update: {
      type: inlineStops ? LayoutAnimation.Types.easeOut : LayoutAnimation.Types.easeInEaseOut,
    },
    delete: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
  });
}

/** 경로 단계의 펼침 상태에 따라 회전하는 화살표를 렌더링합니다. */
export function DisclosureChevron({
  expanded,
  reduceMotion = false,
  size,
  color,
}: {
  expanded: boolean;
  reduceMotion?: boolean;
  size: number;
  color: string;
}) {
  const progress = useRef(new Animated.Value(expanded ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(expanded ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: expanded ? 1 : 0,
      duration: expanded ? DISCLOSURE_OPEN_DURATION : DISCLOSURE_CLOSE_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [expanded, progress, reduceMotion]);

  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <Animated.View pointerEvents="none" style={{ transform: [{ rotate }] }}>
      <Ionicons name="chevron-down-outline" size={size} color={color} />
    </Animated.View>
  );
}

export type RouteStepTimelineProps = {
  routeInfo: RouteInfo;
  selectedStepId?: string;
  selectedPassStop?: {
    stepId: string;
    stopIndex: number;
  };
  onStepPress?: (step: RouteStep) => void;
  onRevealFirstStop?: (row: View, animated: boolean, boardingRow?: View) => void;
  selectedStopRowRef?: React.Ref<View>;
  canShowPassStopOnMap?: (stepId: string, stopIndex: number) => boolean;
  onPassStopPress?: (stepId: string, stopIndex: number) => void;
  canShowAlightingOnMap?: (stepId: string) => boolean;
  onAlightingPress?: (stepId: string) => void;
  preserveStopDisclosureOnLegFocus?: boolean;
  showLegFocus?: boolean;
  allowEndpointPress?: boolean;
  forceDark?: boolean;
  primaryTextColor?: string;
  secondaryTextColor?: string;
  initialExpandedStepId?: string;
  compact?: boolean;
  inlineStationRail?: boolean;
  locationOnly?: boolean;
  hidePlanningClocks?: boolean;
  routePreview?: { summaryDepartureClock?: string; showActualDeparture?: boolean };
  busBoardingScroll?: BusBoardingScroll & { surface: string; border: string };
  realtimeArrivalsEnabled?: boolean;
  realtimeArrivalsActive?: boolean;
  firstArrivalStepIndex?: number;
  showEstimatedClockHeading?: boolean;
  currentGuidance?: { stepId: string };
  currentGuidanceRowRef?: React.RefObject<View | null>;
  stepDisplayNames?: Record<string, string>;
};

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

export type ArrivalRequest =
  | {
      kind: 'SUBWAY';
      stationName: string;
      lineName?: string;
      directionName?: string;
      directionCode?: 'UP' | 'DOWN';
    }
  | (BusArrivalStationIdentifiers & {
      kind: 'BUS';
      routeName?: string;
    });

/** 경로 단계 종류와 환승 여부에 맞는 Ionicons 이름을 선택합니다. */
function getStepIcon(type: RouteStepType): IoniconName {
  if (type === 'ORIGIN') return 'radio-button-on-outline';
  if (type === 'DESTINATION') return 'location-outline';
  if (type === 'TRANSFER') return 'swap-horizontal-outline';
  if (type === 'SUBWAY' || type === 'TRAIN') return 'train-outline';
  if (type === 'BUS' || type === 'INTERCITY_BUS' || type === 'EXPRESS_BUS' || type === 'COACH') return 'bus-outline';
  if (type === 'UNKNOWN') return 'help-circle-outline';
  if (type === 'DRIVE') return 'car-outline';
  if (type === 'BIKE') return 'bicycle-outline';
  return 'swap-horizontal-outline';
}

/** 경로 단계의 이동 수단 아이콘을 색상·크기 정책에 맞춰 렌더링합니다. */
export function StepIconGlyph({
  type,
  color,
  isWaiting,
}: {
  type: RouteStepType;
  color: string;
  isWaiting?: boolean;
}) {
  if (type === 'WALK' && !isWaiting) {
    return <RouteWalkGlyph size={20} color={color} />;
  }
  return (
    <Ionicons
      name={isWaiting ? 'time-outline' : getStepIcon(type)}
      size={20}
      color={color}
    />
  );
}

/** 경로 단계의 노선, 승하차 지점, 이동 설명을 조합해 대표 제목을 만듭니다. */
export function buildStepTitle(step: RouteStep, walkingLabel = '도보', showDuration = true): string {
  if (step.type !== 'WALK') {
    const badge = step.badgeText ?? step.lineName;
    const withoutBadge =
      badge && step.title.startsWith(`${badge} `)
        ? step.title.slice(badge.length + 1)
        : step.title;
    const withoutLegacyDestination = withoutBadge.replace(/\s*승차\s*→.*$/u, '');
    return stripStopAction(withoutLegacyDestination) || stripStopAction(step.title) || badge || withoutBadge;
  }
  if (step.title.trim() !== '도보') return step.title;
  const summary = walkingMetrics(step, showDuration).join(' · ');
  return summary ? `${walkingLabel} ${summary}` : walkingLabel;
}

export function stripStopAction(name: string): string {
  return name.trim().replace(/(?:^|\s)(?:승차|하차)$/u, '').trimEnd();
}

function walkingMetrics(step: RouteStep, showDuration = true): string[] {
  const verifiedSeconds = step.matchedTimeline?.movementSeconds;
  const duration = verifiedSeconds !== undefined ? formatRouteDurationSeconds(verifiedSeconds)
    : typeof step.durationMinutes === 'number' ? `${step.durationMinutes}분` : undefined;
  return [formatRouteDistance(step.distanceMeters), showDuration ? duration : undefined]
    .filter((item): item is string => item !== undefined);
}

/** 승차 구간 사이에서 다음 승차 직전의 도보에만 환승 정보를 표시합니다. */
export function getTransferWalkDestination(steps: readonly RouteStep[], index: number): string | undefined {
  const next = steps[index + 1];
  const step = steps[index];
  const type = step?.type;
  if (step?.journeyPhase === 'BUFFER') return undefined;
  if ((type !== 'WALK' && type !== 'TRANSFER') || !next || !isTransitRideKind(next.type)) return;
  if (type === 'TRANSFER') return formatTransferBoardingTarget(next.type, next.lineName?.trim() || next.badgeText);
  let previousIndex = index - 1;
  while (steps[previousIndex]?.type === 'WALK') previousIndex -= 1;
  const previous = steps[previousIndex];
  if (!previous || !isTransitRideKind(previous.type)) return;
  return formatTransferBoardingTarget(next.type, next.lineName?.trim() || next.badgeText);
}

/** 제목에 이미 있는 도보·대기 시간과 거리만 설명에서 제외합니다. */
export function buildStepDescription(step: RouteStep, title: string, showDuration = true): string | undefined {
  if (!step.description || (step.type !== 'WALK' && step.journeyPhase !== 'BUFFER')) return step.description;
  const titleTokens = new Set(title.split(/[\s·(),]+/u));
  const repeatedMetrics = new Set(walkingMetrics(step).filter(metric => !showDuration || titleTokens.has(metric)));
  return step.description.split('·')
    .map(part => part.trim())
    .filter(part => part && !repeatedMetrics.has(part))
    .join(' · ') || undefined;
}

/** 경로 지점의 이름·주소 중 사용자에게 보여 줄 값을 우선순위에 따라 선택합니다. */
export function getPointLabel(type: RouteStepType): string | undefined {
  if (type === 'ORIGIN') return '출발';
  if (type === 'DESTINATION') return '도착';
  return undefined;
}

export function getBoardingPositionLabel(step: RouteStep): string | undefined {
  const transferPosition = step.recommendedTransferPosition?.trim();
  if (transferPosition) return `빠른 환승 ${transferPosition}`;

  const boardingPosition = step.recommendedBoardingPosition?.trim();
  return boardingPosition ? `추천 승차칸 ${boardingPosition}` : undefined;
}

/** 버스·지하철 이동 단계의 정거장 수와 하차 정보를 한 줄 설명으로 만듭니다. */
export function buildRideDescription(step: RouteStep): string | undefined {
  if (step.description) {
    const description = isIntercityRideKind(step.type)
      ? step.description
        .replace(/ · 예매 (?:상태 미검증|미확인)$/u, '')
        .replace(/(^| · )승차권 입력(?= \d{2}:\d{2})/u, '$1입력 시각')
      : step.description;
    return description
      .replace(/\s*승차\s*→\s*([^·]+?)\s*하차(?=\s*·|\s*$)/gu, ' · $1')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const chunks = [
    typeof step.stationCount === 'number'
      ? `${step.stationCount}${step.type === 'BUS' ? '개 정류장' : '정거장'}`
      : undefined,
    typeof step.durationMinutes === 'number'
      ? `${step.durationMinutes}분`
      : undefined,
  ].filter(Boolean);
  return chunks.join(' · ') || step.description;
}

/** 출발 시각과 구간 오프셋을 시간 레일에 표시할 시각으로 변환합니다. */
export function formatArrivalClock(
  baseValue: string,
  offsetMinutes: number,
): string | undefined {
  const base = new Date(baseValue);
  if (!Number.isFinite(base.getTime()) || !Number.isFinite(offsetMinutes)) return undefined;
  const next = new Date(
    base.getTime() + Math.max(0, offsetMinutes) * 60 * 1000,
  );
  const hours = String(next.getHours()).padStart(2, '0');
  const minutes = String(next.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function navigationRidePlan(route: RouteInfo, step: RouteStep): string | undefined {
  if (route.provider !== 'odsay' || !route.matchedTimeline ||
      (step.type !== 'SUBWAY' && step.type !== 'BUS')) return undefined;
  const basis = route.matchedTimelineBasis;
  const times = step.matchedTimeline;
  if ((basis !== 'TIMETABLE' && basis !== 'PLANNED') || !times ||
      !(Date.parse(times.endAt) > Date.parse(times.startAt))) return undefined;
  const board = formatArrivalClock(times.startAt, 0);
  const alight = formatArrivalClock(times.endAt, 0);
  return `${basis === 'TIMETABLE' || times.timetableRide ? '시간표' : '계획'} 기준 · ${board} 승차 · ${alight} 하차`;
}

/** 경로 단계에서 도착 정보 조회에 사용할 노선 식별 레이블을 추출합니다. */
function getTransitLineLabel(step: RouteStep): string | undefined {
  return step.badgeText ?? step.lineName;
}

/** 버스 도착 조회에 사용할 정류장 식별자 후보를 우선순위대로 선택합니다. */
function pickBusStationIdentifiers(step: RouteStep): BusArrivalStationIdentifiers {
  return step.boardingBusArrival ?? getBusArrivalStationIdentifiers(step.passStops, buildStepTitle(step));
}

/** 경로 단계가 실시간 도착 조회를 지원할 때 API 요청 파라미터를 구성합니다. */
export function getArrivalRequest(step: RouteStep): ArrivalRequest | undefined {
  if (step.type === 'SUBWAY') {
    const stationName = buildStepTitle(step).replace(/\s+/g, ' ').trim();
    if (!stationName) return undefined;
    return {
      kind: 'SUBWAY',
      stationName,
      lineName: getTransitLineLabel(step),
      directionName: step.directionName,
      directionCode: step.directionCode,
    };
  }

  if (step.type === 'BUS') {
    const identifiers = pickBusStationIdentifiers(step);
    if (!identifiers.arsId && !identifiers.nodeId && !identifiers.stationName)
      return undefined;
    return {
      kind: 'BUS',
      ...identifiers,
      routeName: getTransitLineLabel(step),
    };
  }

  return undefined;
}

/** 도착 정보 요청 파라미터를 안정적인 캐시·상태 조회 키로 직렬화합니다. */
export function buildArrivalLookupKey(steps: RouteStep[]): string {
  return steps
    .map(step => {
      const request = getArrivalRequest(step);
      if (!request) return `${step.id}:none`;
      if (request.kind === 'SUBWAY') {
        return `${step.id}:subway:${request.stationName}:${
          request.lineName ?? ''
        }:${request.directionName ?? ''}:${request.directionCode ?? ''}`;
      }
      return `${step.id}:bus:${request.arsId ?? ''}:${request.cityCodeNamespace ?? ''}:${request.cityCode ?? ''}:${
        request.providerCode ?? ''
      }:${request.nodeId ?? ''
      }:${request.stationName ?? ''}:${request.routeName ?? ''}`;
    })
    .join('|');
}

function getReportedWaitSeconds(arrival: TransitArrivalInfo): number | undefined {
  if (typeof arrival.waitSeconds === 'number' && Number.isFinite(arrival.waitSeconds)) {
    return arrival.waitSeconds;
  }
  if (typeof arrival.waitMinutes === 'number' && Number.isFinite(arrival.waitMinutes)) {
    return arrival.waitMinutes * 60;
  }
}

function getExpectedArrivalTime(arrival: TransitArrivalInfo): number | undefined {
  const expected = Date.parse(arrival.expectedAt ?? '');
  if (Number.isFinite(expected)) return expected;

  const waitSeconds = getReportedWaitSeconds(arrival);
  if (waitSeconds === undefined) return undefined;
  // A relative estimate belongs to the original observation, even after a cached refresh.
  const source = Date.parse(arrival.sourceUpdatedAt ?? '');
  const observed = Number.isFinite(source) ? source : Date.parse(arrival.observedAt ?? '');
  const estimate = new Date(observed + Math.max(0, waitSeconds) * 1000).getTime();
  return Number.isFinite(estimate) ? estimate : undefined;
}

export function getStationArrivalExpiry(arrival: TransitArrivalInfo, now: number): number {
  if (arrival.arrivalStatus === 'DEPARTED') return -Infinity;
  const arrived = arrival.arrivalStatus === 'ARRIVED';
  const expected = arrived ? Infinity : getExpectedArrivalTime(arrival) ?? Infinity;
  const maxAgeMs = arrival.provider === 'seoul-openapi' ? 120_000
    : arrival.provider === 'seoul-bus' ? 45_000 : undefined;
  if (maxAgeMs === undefined) return expected;
  const source = Date.parse(arrival.sourceUpdatedAt ?? '');
  if (arrived && !Number.isFinite(source)) return -Infinity;
  const evidenceTime = Number.isFinite(source) ? source : Date.parse(arrival.observedAt ?? '');
  if (!Number.isFinite(evidenceTime)) return expected;
  return evidenceTime <= now + 5_000 ? Math.min(expected, evidenceTime + maxAgeMs) : -Infinity;
}

export function isDisplayableStationArrival(arrival: TransitArrivalInfo, now: number): boolean {
  return now <= getStationArrivalExpiry(arrival, now);
}

const IMMINENT_ARRIVAL_SECONDS = 120;

function remainingArrivalSeconds(arrival: TransitArrivalInfo, now: number): number | undefined {
  const expected = getExpectedArrivalTime(arrival);
  return expected === undefined ? getReportedWaitSeconds(arrival) : (expected - now) / 1000;
}

export function getStationArrivalOrder(arrival: TransitArrivalInfo, now: number): number {
  if (arrival.arrivalStatus === 'ARRIVED') return -Infinity;
  return remainingArrivalSeconds(arrival, now)
    ?? (arrival.arrivalStatus === 'APPROACHING' ? 0 : Infinity);
}

/** Wake at the threshold even if the provider has not sent another update. */
export function getNextStationArrivalChange(arrival: TransitArrivalInfo, now: number): number {
  const expiry = getStationArrivalExpiry(arrival, now);
  if (expiry < now) return Infinity;
  if (arrival.arrivalStatus === 'ARRIVED') return expiry + 1;
  const expected = getExpectedArrivalTime(arrival);
  const seconds = remainingArrivalSeconds(arrival, now);
  if (expected === undefined || seconds === undefined || seconds <= IMMINENT_ARRIVAL_SECONDS) return expiry + 1;
  const nextMinute = expected - (Math.ceil(seconds / 60) - 1) * 60_000;
  return Math.min(expiry + 1, nextMinute);
}

export function getArrivalWaitText(arrival: TransitArrivalInfo, now = Date.now()): string {
  if (arrival.arrivalStatus === 'ARRIVED') return '도착';
  if (arrival.arrivalStatus === 'DEPARTED') return '출발';
  const seconds = remainingArrivalSeconds(arrival, now);
  if (seconds !== undefined) {
    if (seconds < 0) return '예정 시각 지남';
    return seconds <= IMMINENT_ARRIVAL_SECONDS ? '곧 도착' : `${Math.ceil(seconds / 60)}분`;
  }
  if (arrival.arrivalStatus === 'APPROACHING') return '곧 도착';
  return arrival.arrivalMessage?.trim() || '도착 예정';
}

/** 도착 시계와 남은 시간이 같은 관측을 기준으로 표시되도록 합니다. */
export function getArrivalClockText(arrival: TransitArrivalInfo): string | undefined {
  const expected = getExpectedArrivalTime(arrival);
  if (expected === undefined) return undefined;
  const date = new Date(expected);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function getStationArrivalDestination(arrival: TransitArrivalInfo): string {
  const destination = arrival.destinationName?.trim();
  if (!destination) return arrival.direction?.trim() ?? '';
  return /(?:행|방향|방면)$/u.test(destination) ? destination : destination + '행';
}

export function getStationArrivalProgress(arrival: TransitArrivalInfo): string | undefined {
  if (arrival.arrivalStatus === 'ARRIVED' || arrival.arrivalStatus === 'DEPARTED') return undefined;
  const stops = arrival.remainingStops;
  if (typeof stops === 'number' && Number.isInteger(stops) && stops > 0) {
    return stops + (arrival.kind === 'SUBWAY' ? '개 역 전' : '개 정류장 전');
  }
  if (arrival.arrivalStatus === 'PREVIOUS_STOP') return arrival.arrivalStatusLabel?.trim() || undefined;
  return undefined;
}

/** 도착 정보의 방면·종점 데이터를 중복 없이 조합한 안내 문구로 만듭니다. */
export function getArrivalDetailsText(arrival: TransitArrivalInfo, concise = false): string {
  const chunks: string[] = [];
  const destinationName = arrival.destinationName?.trim();
  if (destinationName) chunks.push(`${destinationName}행`);
  else if (arrival.direction?.trim()) chunks.push(arrival.direction.trim());

  if (
    typeof arrival.remainingStops === 'number' &&
    Number.isFinite(arrival.remainingStops)
  ) {
    chunks.push(
      arrival.remainingStops <= 0
        ? '정류장 진입'
        : `${arrival.remainingStops}정류장 전`,
    );
  }
  if (
    arrival.arrivalStatusLabel?.trim() &&
    (arrival.arrivalStatus === 'PREVIOUS_STOP' ||
      arrival.arrivalStatus === 'IN_TRANSIT' && !concise)
  ) {
    chunks.push(arrival.arrivalStatusLabel.trim());
  }
  const vehicleType = arrival.vehicleType?.trim();
  const vehicleTypeAlreadyBadged =
    !!vehicleType &&
    ((arrival.lowFloor && vehicleType.includes('저상')) ||
      (arrival.express &&
        (vehicleType.includes('급행') || vehicleType.includes('특급'))));
  const genericVehicleType = vehicleType === '일반' || vehicleType === '일반 열차' || vehicleType === '일반 버스';
  if (vehicleType && !vehicleTypeAlreadyBadged && !(concise && genericVehicleType)) chunks.push(vehicleType);

  return Array.from(new Set(chunks)).join(' · ');
}

export function getArrivalDirectionText(arrival: TransitArrivalInfo, fallback?: string, concise = false): string {
  const details = getArrivalDetailsText(arrival, concise);
  return concise ? details || fallback || '' : details || arrival.arrivalMessage?.trim() || fallback || '도착 예정';
}

/** 도착 정보 응답 목록에서 가장 최근 갱신 시각을 찾아 반환합니다. */
export function getArrivalUpdatedAt(
  arrivals: TransitArrivalInfo[],
  fallback: string,
): string {
  const timestamps = arrivals
    .map(arrival => {
      const source = Date.parse(arrival.sourceUpdatedAt ?? '');
      return Number.isFinite(source) ? source : Date.parse(arrival.observedAt ?? '');
    })
    .filter(value => Number.isFinite(value));
  if (!timestamps.length) return fallback;
  return new Date(Math.max(...timestamps)).toISOString();
}
