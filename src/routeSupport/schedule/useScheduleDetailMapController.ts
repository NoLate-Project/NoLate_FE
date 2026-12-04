import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, useWindowDimensions } from 'react-native';

import type { TmapCameraState, TmapMapViewHandle, TmapMarker } from '../../modules/map/TmapMapView';
import {
  getCurrentLocation,
  getCurrentLocationPermissionState,
} from '../../modules/map/currentLocation';
import { createLatestRequestGuard } from '../../modules/map/routeAsyncGuard';
import { getPaddedBoundsCamera } from '../../modules/map/routeZoomStyle';
import { overlapsCurrentLocation } from '../../modules/map/routeMarkerPresentation';
import {
  buildSavedRouteMapPresentation,
  getSavedRouteFitCoords,
  getSavedRouteOverviewFitKey,
  getSavedTransitLegBoardCoord,
  getSavedTransitLegCoords,
} from '../../modules/map/savedRouteMapPresentation';
import { buildTransitLegInteractionId, buildTransitStopInteractionId, parseTransitMapInteractionId } from '../../modules/map/transitMapInteraction';
import { getSavedTransitLegStationCoords, routeCoords, toRouteCoord } from '../../modules/map/savedRouteMapGeometry';
import { getLegAlightCoord, nearestPathCoordinate } from '../../modules/map/savedRouteMapMarkers';
import { hasRailLineGeometry, isRailKind } from '../../modules/map/transitRouteGeometry';
import { isTransitRideKind } from '../../modules/map/transitModes';
import { buildSavedRouteDetailInfo } from '../../modules/schedule/savedRouteDetailPresentation';
import { buildSavedTransitProgressFromSteps, buildTransitRouteProgressSegments } from '../../modules/schedule/transitRouteProgress';
import { normalizeStopName, type RoutePassStop, type RouteStep } from '../../modules/schedule/routeInfo';
import type {
  ScheduleItem,
  ScheduleTravelPlan,
} from '../../modules/schedule/types';
import { isRouteDetailEntryRequested } from '../../modules/schedule/routeDetailNavigation';
import { fromISO } from '../../../lib/util/data';
import { buildSavedJourneyInput } from '../../modules/journey/savedJourneyGuidance';
import { useSavedJourneyMapView } from '../../modules/journey/useSavedJourneyPosition';
import {
  APP_ACCENT_BLUE,
  DEFAULT_CAMERA,
  MAP_ACTION_BUTTON_HEIGHT,
  MAP_ACTION_SHEET_GAP,
  showLocationSettingsAlert,
} from './ScheduleDetailChrome';
import { mapCoordFromUnknown, type SheetSnapMode } from './scheduleDetailModel';
import {
  getNavigationFollowCamera, getStableWalkingBearing, getWalkingRouteBearing,
  GUIDANCE_CAMERA_ENTER_MS, GUIDANCE_CAMERA_FOCUS_MS, GUIDANCE_CAMERA_FOLLOW_MS,
  shouldMoveFollowingCamera, shouldPauseFollowingCamera,
} from './navigationMapFollow';

type ScheduleDetailMapControllerOptions = {
  scheduleId?: string;
  item?: ScheduleItem;
  currentMemberId?: number | null;
  inspectedTravelPlan?: ScheduleTravelPlan;
  savedRecommendedDepartureAt?: Date;
  isDark: boolean;
  topInset: number;
  routeMapHeaderHeight: number;
  sheetMinHeight: number;
  sheetVisibleHeight?: number;
  expandedTransitPreview?: boolean;
  openRouteDetail?: string | string[];
  liveActivityEntry?: string;
  reduceMotion: boolean;
  navigationMode: boolean;
  screenVisible?: boolean;
  navigationEnd?: { scheduleId: string; reason: string };
  snapSheet: (mode: SheetSnapMode, reason?: 'live-activity') => void;
};

function isSameRouteStop(a: RoutePassStop, b: RoutePassStop) {
  const name = normalizeStopName(a.name);
  return !!name && name === normalizeStopName(b.name)
    && (!a.code || !b.code || a.code === b.code)
    && (a.sequence == null || b.sequence == null || a.sequence === b.sequence);
}

/**
 * 저장된 경로의 지도 표현, 구간·정류장 초점, 현재 위치 요청과 카메라 맞춤을 관리한다.
 * 일정이 바뀌면 진행 중 위치 요청과 일회성 자동 펼침 표식을 초기화해 이전 일정의 비동기 결과가 섞이지 않게 한다.
 */
export function useScheduleDetailMapController({
  scheduleId,
  item,
  currentMemberId,
  inspectedTravelPlan,
  savedRecommendedDepartureAt,
  isDark,
  topInset,
  routeMapHeaderHeight,
  sheetMinHeight,
  sheetVisibleHeight = sheetMinHeight,
  expandedTransitPreview = false,
  openRouteDetail,
  liveActivityEntry,
  reduceMotion,
  navigationMode,
  screenVisible = true,
  navigationEnd,
  snapSheet,
}: ScheduleDetailMapControllerOptions) {
  const { width: mapWidth, height: mapHeight } = useWindowDimensions();
  const mapRef = useRef<TmapMapViewHandle>(null);
  const lastOverviewFitKeyRef = useRef<string | undefined>(undefined);
  const [mapPitch, setMapPitch] = useState<number>();
  const [mapZoom, setMapZoom] = useState(DEFAULT_CAMERA.zoom);
  const [cameraScaleSample, setCameraScaleSample] = useState<TmapCameraState>();
  const [focusedLegIndex, setFocusedLegIndex] = useState<number | undefined>();
  const [focusedEndpoint, setFocusedEndpoint] = useState<'ORIGIN' | 'DESTINATION'>();
  const hasFocusedMapLocation = focusedLegIndex !== undefined || focusedEndpoint !== undefined;
  const [selectedTransitStop, setSelectedTransitStop] = useState<{
    legIndex: number;
    stopIndex: number;
  }>();
  const [currentLocationCoord, setCurrentLocationCoord] = useState<{
    latitude: number;
    longitude: number;
  }>();
  const [currentLocationPending, setCurrentLocationPending] = useState(false);
  const [followingGuidance, setFollowingGuidance] = useState(navigationMode);
  const followCommandUntilRef = useRef(0);
  const lastFollowCoordRef = useRef<{ latitude: number; longitude: number } | undefined>(undefined);
  const lastFollowCameraRef = useRef<TmapCameraState | undefined>(undefined);
  const lastFollowViewportRef = useRef<string | undefined>(undefined);
  const lastWalkBearingRef = useRef<number | undefined>(undefined);
  const followEntranceUntilRef = useRef(0);
  const currentLocationPendingRef = useRef(false);
  const currentLocationRequestGuardRef = useRef(createLatestRequestGuard());
  const autoOpenedRouteDetailEntryRef = useRef<string | undefined>(undefined);
  const arrivalFocusedRef = useRef(false);
  const arrived = navigationMode && !inspectedTravelPlan && navigationEnd?.scheduleId === scheduleId
    && navigationEnd?.reason === 'DESTINATION_ARRIVED';
  const mapEdgePadding = useMemo(() => ({
    top: expandedTransitPreview ? Math.max(topInset + 88, routeMapHeaderHeight) + 40
      : Math.max(topInset + 124, routeMapHeaderHeight + 52),
    right: 44,
    bottom: sheetVisibleHeight + 12 + (expandedTransitPreview ? 0 : MAP_ACTION_SHEET_GAP + MAP_ACTION_BUTTON_HEIGHT),
    left: 44,
  }), [expandedTransitPreview, routeMapHeaderHeight, sheetVisibleHeight, topInset]);
  /** 참여자 경로 등 표시 대상이 바뀔 때 이전 구간·정류장 선택을 함께 해제한다. */
  const clearRouteFocus = useCallback(() => {
    setFocusedLegIndex(undefined);
    setFocusedEndpoint(undefined);
    setSelectedTransitStop(undefined);
  }, []);

  useEffect(() => {
    clearRouteFocus();
    currentLocationRequestGuardRef.current.invalidate();
    currentLocationPendingRef.current = false;
    setCurrentLocationCoord(undefined);
    setCurrentLocationPending(false);
    lastFollowCoordRef.current = undefined;
    lastFollowCameraRef.current = undefined;
    lastFollowViewportRef.current = undefined;
    autoOpenedRouteDetailEntryRef.current = undefined;
  }, [clearRouteFocus, scheduleId]);

  useEffect(() => {
    setFollowingGuidance(navigationMode);
    followCommandUntilRef.current = Date.now() + 1600;
    lastFollowCoordRef.current = undefined;
    lastFollowCameraRef.current = undefined;
    lastFollowViewportRef.current = undefined;
    lastWalkBearingRef.current = undefined;
    followEntranceUntilRef.current = 0;
  }, [navigationMode, scheduleId]);

  useEffect(
    () => () => {
      currentLocationRequestGuardRef.current.invalidate();
    },
    [],
  );

  const savedDisplayRoute = inspectedTravelPlan?.route ?? item?.route;
  const guidanceInput = useMemo(() => item && currentMemberId != null && !inspectedTravelPlan
    && (item.myTravelPlan?.memberId ?? item.ownerMemberId) === currentMemberId
    ? buildSavedJourneyInput(item.route, item.origin, item.destination) : null,
    [item, currentMemberId, inspectedTravelPlan]);
  const { guidanceActive, position: guidancePosition, mode: guidanceMode, legIndex: guidanceLegIndex,
    followingWalk, offRouteLocation, walkingPaths: guidanceWalkingPaths, rerouteDisplay } =
    useSavedJourneyMapView(guidanceInput, String(item?.id ?? ''));
  useEffect(() => {
    // A one-off location lookup belongs to the state in which it was requested.
    // Never resurrect a pre-guidance dot when the live session ends.
    currentLocationRequestGuardRef.current.invalidate();
    currentLocationPendingRef.current = false;
    setCurrentLocationCoord(undefined);
    setCurrentLocationPending(false);
  }, [guidanceActive]);
  const displayRoute = guidanceActive && !inspectedTravelPlan && rerouteDisplay
    ? rerouteDisplay.route : savedDisplayRoute;
  // Stabilize immutable geometry across the hook's freshness clock; do not refit every second.
  const guidanceWalkingJSON = JSON.stringify(guidanceWalkingPaths);
  const guidanceWalkingCoordinates = useMemo(() => new Map<number, {latitude: number; longitude: number}[]>(
    (JSON.parse(guidanceWalkingJSON) as typeof guidanceWalkingPaths).map(path => [path.legIndex, path.coordinates])), [guidanceWalkingJSON]);
  const walkLegIndex = guidanceLegIndex ?? 0;
  const walkingPath = followingWalk ? guidanceWalkingCoordinates.get(walkLegIndex) : undefined;
  const followViewportKey = JSON.stringify([mapWidth, mapHeight, mapEdgePadding, cameraScaleSample, followingWalk, walkLegIndex]);

  const mapFollowPosition = guidancePosition ?? offRouteLocation;
  const guidanceLatitude = mapFollowPosition?.latitude;
  const guidanceLongitude = mapFollowPosition?.longitude;
  const walkingBearing = useMemo(() => walkingPath && guidanceLatitude != null && guidanceLongitude != null
    ? getWalkingRouteBearing({ latitude: guidanceLatitude, longitude: guidanceLongitude }, walkingPath) : undefined,
  [guidanceLatitude, guidanceLongitude, walkingPath]);
  const followPosition = useCallback((point: { latitude: number; longitude: number }, duration: number) => {
    const map = mapRef.current;
    if (!map) return false;
    const bearing = followingWalk ? getStableWalkingBearing(walkingBearing, lastWalkBearingRef.current) : undefined;
    const target = getNavigationFollowCamera(point, {
      width: mapWidth, height: mapHeight, padding: mapEdgePadding,
    }, followingWalk, bearing ?? 0, cameraScaleSample);
    if (!target) return false;
    lastWalkBearingRef.current = bearing;
    lastFollowCoordRef.current = point;
    lastFollowCameraRef.current = target;
    lastFollowViewportRef.current = followViewportKey;
    const now = Date.now();
    followEntranceUntilRef.current = !reduceMotion && duration === GUIDANCE_CAMERA_ENTER_MS ? now + duration : 0;
    followCommandUntilRef.current = now + (reduceMotion ? 180 : duration + 250);
    map.animateCameraTo({ ...target, duration: reduceMotion ? 0 : duration });
    return true;
  }, [cameraScaleSample, followViewportKey, followingWalk, mapEdgePadding, mapHeight, mapWidth, reduceMotion, walkingBearing]);
  useEffect(() => {
    if (arrived || !navigationMode || !followingGuidance || guidanceLatitude == null || guidanceLongitude == null) return;
    const next = { latitude: guidanceLatitude, longitude: guidanceLongitude };
    const run = () => {
      const previous = lastFollowCoordRef.current;
      const firstBearing = followingWalk && walkingBearing !== undefined && lastWalkBearingRef.current === undefined;
      if (!firstBearing && !shouldMoveFollowingCamera(previous, next) && lastFollowViewportRef.current === followViewportKey) return;
      followPosition(next, !previous && followingWalk ? GUIDANCE_CAMERA_ENTER_MS : GUIDANCE_CAMERA_FOLLOW_MS);
    };
    const wait = followEntranceUntilRef.current - Date.now();
    // Tile calibration and a new GPS fix can arrive before the entrance settles.
    if (wait > 0 && !reduceMotion) {
      const timer = setTimeout(run, wait);
      return () => clearTimeout(timer);
    }
    run();
  }, [arrived, followPosition, followingGuidance, followViewportKey, followingWalk, guidanceLatitude, guidanceLongitude, navigationMode, reduceMotion, walkingBearing]);
  const displayOrigin = guidanceActive && !inspectedTravelPlan && rerouteDisplay
    ? rerouteDisplay.origin : inspectedTravelPlan?.origin ?? item?.origin;
  const displayDestination =
    inspectedTravelPlan?.destination ?? item?.destination;
  const savedDisplayTravelMinutes =
    inspectedTravelPlan?.travelMinutes ?? item?.travelMinutes;
  const displayTravelMode = inspectedTravelPlan?.travelMode ?? item?.travelMode;
  const displayDepartureAt = inspectedTravelPlan?.departAt
    ? fromISO(inspectedTravelPlan.departAt)
    : savedRecommendedDepartureAt;
  const mapPresentation = useMemo(
    () =>
      buildSavedRouteMapPresentation({
        route: displayRoute,
        origin: displayOrigin ?? undefined,
        destination: displayDestination ?? undefined,
        mapZoom,
        isDark,
        focusedLegIndex,
        selectedTransitStop,
        guidanceWalkingPaths: guidanceWalkingCoordinates,
      }),
    [
      displayDestination,
      displayOrigin,
      displayRoute,
      focusedLegIndex,
      selectedTransitStop,
      isDark,
      mapZoom,
      guidanceWalkingCoordinates,
    ],
  );
  const {
    routeOption,
    routeLegs,
    pathOverlays: displayPathOverlays,
    markers,
  } = mapPresentation;
  const displayMarkers = useMemo<TmapMarker[]>(() => {
    const markerStyle = guidanceMode === 'WALK' ? 'walk' : guidanceMode === 'SUBWAY' ? 'subway'
      : guidanceMode === 'BUS' ? 'bus' : null;
    if (guidancePosition) {
      const activeWalk = navigationMode && markerStyle === 'walk' && guidanceLegIndex !== undefined
        ? buildTransitLegInteractionId(guidanceLegIndex) : null;
      // The moving walking symbol already identifies this leg on the map.
      const routeMarkers = navigationMode && markerStyle ? markers.filter(marker =>
        !(activeWalk && marker.markerStyle === 'walk' && marker.interactionId === activeWalk)
        && !overlapsCurrentLocation(marker, guidancePosition, mapZoom)) : markers;
      return [...routeMarkers, {
        id: 'schedule-detail-guidance-location', ...guidancePosition,
        ...(navigationMode && markerStyle
          ? { displayType: 'station', stationVariant: 'current-location', markerStyle, dotSize: 34 }
          : { displayType: 'dot', dotSize: 14 }),
        tintColor: APP_ACCENT_BLUE, badgeBorderColor: '#FFFFFF', zIndex: navigationMode ? 5000 : 1001,
      }];
    }
    if (guidanceActive && offRouteLocation) return [...markers, {
      id: 'schedule-detail-off-route-device-location', ...offRouteLocation,
      displayType: 'dot' as const, tintColor: APP_ACCENT_BLUE, badgeBorderColor: '#FFFFFF', dotSize: 14, zIndex: 1001,
    }];
    if (guidanceActive || !currentLocationCoord) return markers;
    return [
      ...markers,
      {
        id: 'schedule-detail-current-location',
        ...currentLocationCoord,
        displayType: 'dot' as const,
        tintColor: APP_ACCENT_BLUE,
        badgeBorderColor: '#FFFFFF',
        dotSize: 14,
        zIndex: 1000,
      },
    ];
  }, [currentLocationCoord, guidanceActive, guidancePosition, guidanceMode, guidanceLegIndex, mapZoom, navigationMode, markers, offRouteLocation]);
  const mapCoords = useMemo(
    () =>
      getSavedRouteFitCoords(
        displayRoute,
        displayOrigin ?? undefined,
        displayDestination ?? undefined,
        guidanceWalkingCoordinates,
      ),
    [displayDestination, displayOrigin, displayRoute, guidanceWalkingCoordinates],
  );
  const arrivalCoord = arrived ? mapCoordFromUnknown(markers.find(marker => marker.id === 'destination'))
    ?? mapCoordFromUnknown(displayDestination) ?? mapCoords.at(-1) : undefined;
  const arrivalLatitude = arrivalCoord && Number.isFinite(arrivalCoord.latitude)
    && Math.abs(arrivalCoord.latitude) <= 90 ? arrivalCoord.latitude : undefined;
  const arrivalLongitude = arrivalCoord && Number.isFinite(arrivalCoord.longitude)
    && Math.abs(arrivalCoord.longitude) <= 180 ? arrivalCoord.longitude : undefined;
  const fitRouteCoordinates = useCallback((coords: typeof mapCoords, padding = mapEdgePadding) => {
    const map = mapRef.current;
    if (!map || coords.length < 2) return;
    if (!reduceMotion && !navigationMode) {
      map.fitToCoordinates(coords, { edgePadding: padding });
      return;
    }

    const { latitude, longitude } = coords[0];
    const bounds = { minLat: latitude, maxLat: latitude, minLng: longitude, maxLng: longitude };
    for (const coord of coords) {
      bounds.minLat = Math.min(bounds.minLat, coord.latitude);
      bounds.maxLat = Math.max(bounds.maxLat, coord.latitude);
      bounds.minLng = Math.min(bounds.minLng, coord.longitude);
      bounds.maxLng = Math.max(bounds.maxLng, coord.longitude);
    }
    const target = getPaddedBoundsCamera(bounds, {
      width: mapWidth, height: mapHeight, padding,
    }, { wholeZoomLevels: true, boundsPaddingFactor: 1.08, cameraScaleSample });
    if (target) map.animateCameraTo({ ...target, pitchDegrees: 0, bearingDegrees: 0, duration: reduceMotion ? 0 : 420 });
  }, [cameraScaleSample, mapEdgePadding, mapHeight, mapWidth, navigationMode, reduceMotion]);
  const overviewFitKey = useMemo(() => {
    const key = getSavedRouteOverviewFitKey(mapCoords, mapEdgePadding);
    if (!key || !reduceMotion) return key;
    return `${key}:${cameraScaleSample ? 'direct-measured' : 'direct'}`;
  }, [cameraScaleSample, mapCoords, mapEdgePadding, reduceMotion]);
  const routeDetailInfo = useMemo(
    () =>
      buildSavedRouteDetailInfo({
        route: displayRoute,
        routeAlternative: routeOption,
        origin: displayOrigin ?? undefined,
        destination: displayDestination ?? undefined,
        departureAt: displayDepartureAt,
      }),
    [
      displayDepartureAt,
      displayDestination,
      displayOrigin,
      displayRoute,
      routeOption,
    ],
  );
  const routeProgressSegments = useMemo(
    () => routeLegs.length > 0
      ? buildTransitRouteProgressSegments(routeLegs)
      : displayTravelMode === 'TRANSIT'
        ? buildSavedTransitProgressFromSteps(routeDetailInfo?.steps)
        : [],
    [displayTravelMode, routeDetailInfo?.steps, routeLegs],
  );
  const routeTravelSteps = useMemo(
    () =>
      routeDetailInfo?.steps.filter(
        step => step.type !== 'ORIGIN' && step.type !== 'DESTINATION',
      ) ?? [],
    [routeDetailInfo],
  );
  const selectedRouteStepId =
    typeof focusedLegIndex === 'number'
      ? routeTravelSteps[focusedLegIndex]?.id
      : routeDetailInfo?.steps.find(step => step.type === focusedEndpoint)?.id;
  const selectedStep = selectedTransitStop
    ? routeTravelSteps[selectedTransitStop.legIndex]
    : undefined;
  const selectedRawStop = selectedTransitStop
    ? routeLegs[selectedTransitStop.legIndex]?.passStops?.[selectedTransitStop.stopIndex]
    : undefined;
  const selectedRoutePassStopName = selectedRawStop?.name.replace(/\s+/g, ' ').trim() || undefined;
  // Saved timeline rows can omit unnamed provider stops, so raw indices are not row indices.
  const matchingStopRows = selectedRawStop && selectedRoutePassStopName
    ? (selectedStep?.passStops ?? []).flatMap((stop, index) =>
        isSameRouteStop(stop, selectedRawStop) ? [index] : [])
    : [];
  const selectedRoutePassStop = selectedStep && matchingStopRows.length === 1
    ? { stepId: selectedStep.id, stopIndex: matchingStopRows[0] }
    : undefined;

  useEffect(() => {
    const entry = liveActivityEntry ?? (isRouteDetailEntryRequested(openRouteDetail) ? item?.id : undefined);
    if (
      !item ||
      !entry ||
      autoOpenedRouteDetailEntryRef.current === entry ||
      (!routeDetailInfo &&
        !savedDisplayTravelMinutes &&
        item.routeSetupRequired !== true)
    )
      return;

    // Notification/native alarm entry expands once after the route-backed sheet exists.
    // Keeping the one-shot marker prevents an offline action retry or a rerender from
    // repeatedly overriding the user's manual collapse gesture.
    autoOpenedRouteDetailEntryRef.current = entry;
    snapSheet('expanded', liveActivityEntry ? 'live-activity' : undefined);
  }, [
    item,
    liveActivityEntry,
    openRouteDetail,
    routeDetailInfo,
    savedDisplayTravelMinutes,
    snapSheet,
  ]);

  const focusRouteLeg = useCallback(
    (legIndex: number) => {
      const leg = routeLegs[legIndex];
      if (!leg) return;
      setFollowingGuidance(false);

      const legCoords = leg.kind === 'WALK' ? guidanceWalkingCoordinates.get(legIndex) ?? getSavedTransitLegCoords(leg) : getSavedTransitLegCoords(leg);
      setFocusedLegIndex(legIndex);
      setFocusedEndpoint(undefined);
      setSelectedTransitStop(undefined);
      snapSheet('compact');
      const padding = leg.kind === 'WALK' ? {
        ...mapEdgePadding,
        bottom: sheetMinHeight + MAP_ACTION_SHEET_GAP + MAP_ACTION_BUTTON_HEIGHT + 12,
      } : mapEdgePadding;
      fitRouteCoordinates(legCoords.length < 2 && isRailKind(leg.kind) ? getSavedTransitLegStationCoords(leg) : legCoords, padding);
    },
    [fitRouteCoordinates, routeLegs, snapSheet, guidanceWalkingCoordinates, mapEdgePadding, sheetMinHeight],
  );

  const focusRouteBoardingPoint = useCallback(
    (legIndex: number) => {
      const boardingCoord = routeLegs[legIndex]?.kind === 'WALK' ? undefined
        : getSavedTransitLegBoardCoord(routeLegs, legIndex);
      if (!boardingCoord) {
        focusRouteLeg(legIndex);
        return;
      }
      setFollowingGuidance(false);

      setFocusedLegIndex(legIndex);
      setFocusedEndpoint(undefined);
      setSelectedTransitStop(undefined);
      snapSheet('compact');
      mapRef.current?.animateCameraTo({
        ...boardingCoord,
        zoom: 17.2,
        ...(navigationMode ? { pitchDegrees: 0, bearingDegrees: 0 } : {}),
        duration: reduceMotion ? 0 : 520,
      });
    },
    [focusRouteLeg, routeLegs, snapSheet, reduceMotion, navigationMode],
  );

  const focusRouteEndpoint = useCallback(
    (step: RouteStep) => {
      if (step.type !== 'ORIGIN' && step.type !== 'DESTINATION') return;
      const endpoint =
        step.type === 'ORIGIN' ? displayOrigin : displayDestination;
      const routeEndpointCoord =
        step.type === 'ORIGIN' ? mapCoords[0] : mapCoords[mapCoords.length - 1];
      const endpointCoord =
        mapCoordFromUnknown(endpoint) ??
        mapCoordFromUnknown(step.coordinates?.[0]) ??
        mapCoordFromUnknown(routeEndpointCoord);
      if (!endpointCoord) return;
      setFollowingGuidance(false);

      setFocusedLegIndex(undefined);
      setFocusedEndpoint(step.type);
      setSelectedTransitStop(undefined);
      snapSheet('compact');
      mapRef.current?.animateCameraTo({
        ...endpointCoord,
        zoom: 17.2,
        ...(navigationMode ? { pitchDegrees: 0, bearingDegrees: 0 } : {}),
        duration: reduceMotion ? 0 : 520,
      });
    },
    [displayDestination, displayOrigin, mapCoords, snapSheet, reduceMotion, navigationMode],
  );

  const focusTransitStop = useCallback(
    (legIndex: number, stopIndex: number) => {
      const leg = routeLegs[legIndex];
      const rawCoord = toRouteCoord(leg?.passStops?.[stopIndex]?.coord);
      if (!leg || !rawCoord) return;
      const interactionId = buildTransitStopInteractionId(legIndex, stopIndex);
      const marker = markers.find(candidate => candidate.interactionId === interactionId);
      const stopPath = !isRailKind(leg.kind) || hasRailLineGeometry(leg) ? routeCoords(leg.pathCoords) : [];
      const coord = mapCoordFromUnknown(marker ?? nearestPathCoordinate(rawCoord, stopPath));
      if (!coord) return;
      setFollowingGuidance(false);

      setFocusedLegIndex(legIndex);
      setFocusedEndpoint(undefined);
      setSelectedTransitStop({ legIndex, stopIndex });
      snapSheet('compact');
      mapRef.current?.animateCameraTo({
        ...coord,
        zoom: 17.2,
        ...(navigationMode ? { pitchDegrees: 0, bearingDegrees: 0 } : {}),
        duration: reduceMotion ? 0 : 420,
      });
    },
    [markers, routeLegs, snapSheet, reduceMotion, navigationMode],
  );

  const timelineStopTargets = useMemo(() => new Map(routeTravelSteps.flatMap((step, legIndex) => {
    const leg = routeLegs[legIndex];
    if (!isTransitRideKind(step.type) || leg?.kind !== step.type || !leg.passStops?.length) return [];
    const rawStops = leg.passStops;
    return (step.passStops ?? []).flatMap((stop, rowIndex, rows) => {
      if (rowIndex === 0 || rowIndex === rows.length - 1) return [];
      const matches = rawStops.flatMap((raw, stopIndex) =>
        isSameRouteStop(stop, raw) ? [stopIndex] : []);
      const [stopIndex] = matches;
      if (matches.length !== 1 || stopIndex === 0 || stopIndex === rawStops.length - 1
        || !toRouteCoord(rawStops[stopIndex].coord)) return [];
      return [[`${step.id}:${rowIndex}`, { legIndex, stopIndex }] as const];
    });
  })), [routeLegs, routeTravelSteps]);

  const canShowPassStopOnMap = useCallback((stepId: string, index: number) =>
    timelineStopTargets.has(`${stepId}:${index}`), [timelineStopTargets]);

  const alightingTargets = useMemo(() => new Map(routeTravelSteps.flatMap((step, index) => {
    const leg = routeLegs[index];
    if (!navigationMode || !isTransitRideKind(step.type) || leg?.kind !== step.type || !step.alightingName) return [];
    const walkStart = step.alightingExit ? guidanceWalkingCoordinates.get(index + 1)?.[0] : undefined;
    const coord = walkStart ?? mapCoordFromUnknown(getLegAlightCoord(routeLegs, index));
    return coord ? [[step.id, { index, coord }] as const] : [];
  })), [guidanceWalkingCoordinates, navigationMode, routeLegs, routeTravelSteps]);

  const canShowAlightingOnMap = useCallback((stepId: string) => alightingTargets.has(stepId), [alightingTargets]);
  const handleRouteAlightingPress = useCallback((stepId: string) => {
    const target = alightingTargets.get(stepId);
    if (!target) return;
    const { latitude, longitude } = target.coord;
    const camera = getPaddedBoundsCamera({
      minLat: latitude, maxLat: latitude, minLng: longitude, maxLng: longitude,
    }, {
      width: mapWidth, height: mapHeight,
      padding: { ...mapEdgePadding, bottom: sheetMinHeight + MAP_ACTION_SHEET_GAP + MAP_ACTION_BUTTON_HEIGHT + 12 },
    }, { minZoom: 17, maxZoom: 17, cameraScaleSample });
    if (!camera) return;
    setFollowingGuidance(false);
    setFocusedLegIndex(target.index);
    setFocusedEndpoint(undefined);
    setSelectedTransitStop(undefined);
    snapSheet('compact');
    mapRef.current?.animateCameraTo({ ...camera, pitchDegrees: 0, bearingDegrees: 0,
      duration: reduceMotion ? 0 : GUIDANCE_CAMERA_FOCUS_MS });
  }, [alightingTargets, cameraScaleSample, mapEdgePadding, mapHeight, mapWidth, reduceMotion, sheetMinHeight, snapSheet]);

  const handleRoutePassStopPress = useCallback((stepId: string, index: number) => {
    const target = timelineStopTargets.get(`${stepId}:${index}`);
    if (target) focusTransitStop(target.legIndex, target.stopIndex);
  }, [focusTransitStop, timelineStopTargets]);

  const handleMapMarkerPress = useCallback(
    (event: { interactionId?: string }) => {
      const interaction = parseTransitMapInteractionId(event.interactionId);
      if (!interaction) return;
      if (interaction.kind === 'leg') {
        focusRouteLeg(interaction.legIndex);
        return;
      }

      focusTransitStop(interaction.legIndex, interaction.stopIndex);
    },
    [focusRouteLeg, focusTransitStop],
  );

  const handleRouteStepPress = useCallback(
    (step: RouteStep) => {
      if (step.type === 'ORIGIN' || step.type === 'DESTINATION') {
        focusRouteEndpoint(step);
        return;
      }

      const legIndex = routeTravelSteps.findIndex(
        candidate => candidate.id === step.id,
      );
      if (legIndex < 0) return;
      focusRouteBoardingPoint(legIndex);
    },
    [focusRouteBoardingPoint, focusRouteEndpoint, routeTravelSteps],
  );

  const handleMapZoomChanged = useCallback((zoom: number) => {
    if (!Number.isFinite(zoom)) return;
    setMapZoom(current => (Math.abs(current - zoom) < 0.04 ? current : zoom));
  }, []);

  const handleMapCameraChanged = useCallback((nextCamera: TmapCameraState) => {
    if (typeof nextCamera.pitchDegrees === 'number') setMapPitch(Math.round(nextCamera.pitchDegrees));
    const scale = nextCamera.metersPerPixel;
    if ((reduceMotion || navigationMode && followingGuidance) && typeof scale === 'number' && Number.isFinite(scale) && scale > 0) {
      setCameraScaleSample(previous => previous ?? nextCamera);
    }
    if (!navigationMode || !followingGuidance || !mapFollowPosition) return;
    const now = Date.now();
    const last = lastFollowCameraRef.current;
    const manuallyZoomed = last && now >= followCommandUntilRef.current && Math.abs(nextCamera.zoom - last.zoom) >= 1;
    if (manuallyZoomed || shouldPauseFollowingCamera(nextCamera, last ?? mapFollowPosition, now, followCommandUntilRef.current)) {
      setFollowingGuidance(false);
    }
  }, [followingGuidance, mapFollowPosition, navigationMode, reduceMotion]);

  const moveToCurrentLocation = useCallback(async () => {
    clearRouteFocus();
    if (navigationMode && mapFollowPosition) {
      if (followPosition(mapFollowPosition, GUIDANCE_CAMERA_FOCUS_MS)) setFollowingGuidance(true);
      return;
    }
    if (currentLocationPendingRef.current) return;

    const guard = currentLocationRequestGuardRef.current;
    const requestId = guard.begin();
    currentLocationPendingRef.current = true;
    setCurrentLocationPending(true);
    try {
      const permissionState = await getCurrentLocationPermissionState();
      if (!guard.isCurrent(requestId)) return;
      if (!permissionState.servicesEnabled) {
        showLocationSettingsAlert(
          '위치 서비스가 꺼져 있어요',
          '지도에서 내 위치를 보려면 기기 위치 서비스를 켜 주세요.',
          true,
        );
        return;
      }
      if (!permissionState.granted && !permissionState.canAskAgain) {
        showLocationSettingsAlert(
          '위치 권한이 필요해요',
          '지도에서 내 위치를 보려면 설정에서 NoLate의 위치 권한을 허용해 주세요.',
        );
        return;
      }

      const coord = await getCurrentLocation();
      if (!guard.isCurrent(requestId)) return;
      setCurrentLocationCoord(coord);
      if (navigationMode) {
        followCommandUntilRef.current = Date.now() + 1600;
        setFollowingGuidance(true);
      }
      mapRef.current?.animateCameraTo({
        ...coord,
        zoom: 16,
        duration: reduceMotion ? 0 : 420,
      });
    } catch {
      if (!guard.isCurrent(requestId)) return;
      const permissionState = await getCurrentLocationPermissionState().catch(
        () => undefined,
      );
      if (!guard.isCurrent(requestId)) return;
      if (permissionState && !permissionState.servicesEnabled) {
        showLocationSettingsAlert(
          '위치 서비스가 꺼져 있어요',
          '지도에서 내 위치를 보려면 기기 위치 서비스를 켜 주세요.',
          true,
        );
        return;
      }
      if (
        permissionState &&
        !permissionState.granted &&
        !permissionState.canAskAgain
      ) {
        showLocationSettingsAlert(
          '위치 권한이 필요해요',
          '지도에서 내 위치를 보려면 설정에서 NoLate의 위치 권한을 허용해 주세요.',
        );
        return;
      }
      Alert.alert(
        '현재 위치를 찾을 수 없어요',
        '잠시 후 내 위치를 다시 눌러 주세요. 저장한 경로는 계속 볼 수 있어요.',
      );
    } finally {
      if (guard.isCurrent(requestId)) {
        currentLocationPendingRef.current = false;
        setCurrentLocationPending(false);
      }
    }
  }, [clearRouteFocus, followPosition, mapFollowPosition, navigationMode, reduceMotion]);
  const camera = useMemo(() => {
    if (arrivalLatitude != null && arrivalLongitude != null)
      return { latitude: arrivalLatitude, longitude: arrivalLongitude, zoom: 17.2 };
    if (mapCoords.length === 0) return DEFAULT_CAMERA;
    const latitude =
      mapCoords.reduce((sum, coord) => sum + coord.latitude, 0) /
      mapCoords.length;
    const longitude =
      mapCoords.reduce((sum, coord) => sum + coord.longitude, 0) /
      mapCoords.length;
    return { latitude, longitude, zoom: mapCoords.length > 1 ? 11 : 14 };
  }, [arrivalLatitude, arrivalLongitude, mapCoords]);

  const fitMap = useCallback((force = false) => {
    const map = mapRef.current;
    if (!map || mapCoords.length < 2 || !overviewFitKey) return;
    if (!force && lastOverviewFitKeyRef.current === overviewFitKey) return;

    lastOverviewFitKeyRef.current = overviewFitKey;
    fitRouteCoordinates(mapCoords);
  }, [fitRouteCoordinates, mapCoords, overviewFitKey]);

  const showWholeRoute = useCallback(() => {
    setFollowingGuidance(false);
    clearRouteFocus();
    fitMap(true);
  }, [clearRouteFocus, fitMap]);

  useEffect(() => {
    if (!arrived) { arrivalFocusedRef.current = false; return; }
    if (arrivalFocusedRef.current || arrivalLatitude == null || arrivalLongitude == null || !mapRef.current) return;
    arrivalFocusedRef.current = true;
    setFollowingGuidance(false);
    setFocusedLegIndex(undefined);
    setFocusedEndpoint('DESTINATION');
    setSelectedTransitStop(undefined);
    snapSheet('compact');
    mapRef.current.animateCameraTo({ latitude: arrivalLatitude, longitude: arrivalLongitude,
      zoom: 17.2, pitchDegrees: 0, bearingDegrees: 0, duration: reduceMotion ? 0 : 420 });
  }, [arrived, arrivalLatitude, arrivalLongitude, reduceMotion, snapSheet]);

  useEffect(() => {
    if (arrived || hasFocusedMapLocation) return;
    if (navigationMode && (lastFollowCoordRef.current || (followingGuidance && mapFollowPosition))) return;
    fitMap();
  }, [arrived, fitMap, followingGuidance, mapFollowPosition, hasFocusedMapLocation, navigationMode]);

  return {
    camera,
    canShowAlightingOnMap,
    canShowPassStopOnMap,
    clearRouteFocus,
    currentLocationPending,
    displayDestination,
    displayMarkers,
    displayOrigin,
    displayPathOverlays,
    savedDisplayTravelMinutes,
    displayTravelMode,
    handleMapMarkerPress,
    handleMapCameraChanged,
    handleMapZoomChanged,
    handleRouteStepPress,
    handleRouteAlightingPress,
    handleRoutePassStopPress,
    mapCoords,
    mapRef,
    mapZoom,
    mapPitch,
    moveToCurrentLocation,
    showWholeRoute,
    routeDetailInfo,
    routeOption,
    routeProgressSegments,
    focusedLegIndex,
    hasFocusedMapLocation,
    selectedRoutePassStop,
    selectedRoutePassStopName,
    selectedRouteStepId,
  };
}
