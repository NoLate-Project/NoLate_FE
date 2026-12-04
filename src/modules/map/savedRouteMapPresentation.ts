import type { Place } from '../schedule/types';
import { getRouteInfoFromRoute, type RouteInfo } from '../schedule/routeInfo';

import type { TmapLatLng, TmapPathOverlay } from './TmapMapView';
import { buildWalkingRouteMarkers, type WalkingMarkerPath } from './routeMarkerPresentation';

import { applyTransitRouteThemeToOverlay } from './transitRoutePresentation';
import { requiresSegmentedTransitPath } from './transitRouteGeometry';
import type { RouteAlternativeOption, TransitLegDetail } from './routingService';

import {
  compactConsecutiveMapCoords,
  getExplicitSavedRouteRootPathCoords,
  getSavedRouteAlternative,
  getSavedRoutePathCoords,
  distinctMapCoords,
  toMapCoord,
  getSavedTransitLegCoords,
  getSavedTransitLegStationCoords,
  isTrustedStoredWalkGeometrySource,
  type SavedRouteMapPresentation,
  type SavedRouteMapPresentationInput,
} from './savedRouteMapGeometry';
import {
  buildFocusedLegOverlay,
  buildRouteInfoPathOverlays,
  buildTransitLegOverlay,
  getStoredTransitOverlayAssignments,
  isValidStoredTransitAccessLink,
  parseStoredPathOverlays,
  styleNonTransitOverlay,
  styleStoredTransitOverlay,
} from './savedRouteMapOverlays';
import {
  buildNonTransitOverlays,
  buildRouteMarkers,
  buildTransitOptionPath,
  normalizeLegacySavedTransitLegs,
  placeCoord,
} from './savedRouteMapMarkers';

export type {
  SavedRouteMapPresentation,
  StoredRouteOverlayGeometryProvenance,
} from './savedRouteMapGeometry';
export {
  getSavedRouteAlternative,
  getSavedRouteOverviewFitKey,
  getSavedTransitLegCoords,
  getStoredRouteOverlayGeometryProvenance,
  resolveDetailedWalkGeometrySource,
} from './savedRouteMapGeometry';
export { getSavedTransitLegBoardCoord } from './savedRouteMapMarkers';

function canUseAggregatePath(
  legs: TransitLegDetail[],
  guidanceWalkingPaths: SavedRouteMapPresentationInput['guidanceWalkingPaths'],
): boolean {
  // A flattened path can reconnect rail or intercity bus segments without line geometry.
  return !legs.some(leg => requiresSegmentedTransitPath(leg.kind)) && legs.some(
    (leg, index) => !(leg.kind === 'WALK' && guidanceWalkingPaths?.has(index)) &&
      getSavedTransitLegCoords(leg).length < 2,
  );
}

function hasSegmentedTransitSteps(routeInfo: RouteInfo | undefined, option?: RouteAlternativeOption): routeInfo is RouteInfo {
  return (!option || option.mode === 'TRANSIT') && routeInfo?.steps.some(step => requiresSegmentedTransitPath(step.type)) === true;
}

/** 저장 presentation 중 실제로 채택될 geometry만 사용해 고정 bounds를 만든다. */
export function getSavedRouteFitCoords(
  route: unknown,
  origin?: Place,
  destination?: Place,
  guidanceWalkingPaths?: ReadonlyMap<number, TmapLatLng[]>,
): TmapLatLng[] {
  const routeOption = getSavedRouteAlternative(route);
  const storedLegs = Array.isArray(routeOption?.transitLegs)
    ? routeOption.transitLegs
    : [];
  const legs = normalizeLegacySavedTransitLegs(
    route,
    storedLegs,
    placeCoord(origin),
    placeCoord(destination),
  );
  const storedOverlays = parseStoredPathOverlays(route);
  const legacyRouteInfo = legs.length === 0 ? getRouteInfoFromRoute(route) : undefined;
  let activeGeometry: TmapLatLng[];

  if (routeOption?.mode === 'TRANSIT' && legs.length > 0) {
    const assignments = getStoredTransitOverlayAssignments(
      storedOverlays,
      legs,
    );
    const storedOverlayIndexByLeg = new Map(
      [...assignments].map(([overlayIndex, legIndex]) => [
        legIndex,
        overlayIndex,
      ]),
    );
    const legGeometry = legs.flatMap((leg, legIndex) => {
      const walking = leg.kind === 'WALK' ? guidanceWalkingPaths?.get(legIndex) : undefined;
      if (walking) return walking;
      // A legacy WALK repaired below is authoritative. Reusing a persisted
      // overlay for that leg would put the old loop back into fit bounds.
      const overlayIndex =
        leg !== storedLegs[legIndex]
          ? undefined
          : storedOverlayIndexByLeg.get(legIndex);
      const coords = typeof overlayIndex === 'number'
        ? storedOverlays[overlayIndex]?.coords ?? getSavedTransitLegCoords(leg)
        : getSavedTransitLegCoords(leg);
      return coords.length < 2 && requiresSegmentedTransitPath(leg.kind) ? getSavedTransitLegStationCoords(leg) : coords;
    });
    const routeFallback = canUseAggregatePath(legs, guidanceWalkingPaths)
      ? getExplicitSavedRouteRootPathCoords(route)
      : [];
    activeGeometry =
      routeFallback.length >= 2
        ? [...routeFallback, ...legGeometry]
        : legGeometry;
  } else if (hasSegmentedTransitSteps(legacyRouteInfo, routeOption)) {
    activeGeometry = buildRouteInfoPathOverlays(legacyRouteInfo, 13, false).flatMap(overlay => overlay.coords);
  } else if (storedOverlays.length > 0) {
    activeGeometry = storedOverlays.flatMap(overlay => overlay.coords);
  } else {
    activeGeometry = getSavedRoutePathCoords(route, legs);
  }

  return distinctMapCoords([
    ...activeGeometry,
    ...[toMapCoord(origin), toMapCoord(destination)].filter(
      (coord): coord is TmapLatLng => !!coord,
    ),
  ]);
}

export function buildSavedRouteMapPresentation({
  route,
  origin,
  destination,
  mapZoom,
  isDark,
  focusedLegIndex,
  selectedTransitStop,
  guidanceWalkingPaths,
}: SavedRouteMapPresentationInput): SavedRouteMapPresentation {
  const storedRouteOption = getSavedRouteAlternative(route);
  const routeInfo = getRouteInfoFromRoute(route);
  const storedRouteLegs = Array.isArray(storedRouteOption?.transitLegs)
    ? storedRouteOption.transitLegs
    : [];
  const routeLegs = normalizeLegacySavedTransitLegs(
    route,
    storedRouteLegs,
    placeCoord(origin),
    placeCoord(destination),
  );
  const normalizedTransitPath =
    routeLegs !== storedRouteLegs
      ? buildTransitOptionPath(routeLegs)
      : undefined;
  const routeOption =
    storedRouteOption && routeLegs !== storedRouteLegs
      ? {
          ...storedRouteOption,
          transitLegs: routeLegs,
          pathCoords: normalizedTransitPath ?? storedRouteOption.pathCoords,
        }
      : storedRouteOption;
  // Some older schedules retain a timeline and a flattened map line, but no provider legs.
  const legacyTransitOverlays = routeLegs.length === 0 && hasSegmentedTransitSteps(routeInfo, routeOption)
    ? buildRouteInfoPathOverlays(routeInfo, mapZoom, isDark)
    : undefined;
  const pathCoords =
    routeOption?.mode === 'TRANSIT' && routeLegs.length > 0
      ? compactConsecutiveMapCoords(routeLegs.flatMap((leg, index) =>
          leg.kind === 'WALK' && guidanceWalkingPaths?.has(index) ? guidanceWalkingPaths.get(index)! : getSavedTransitLegCoords(leg)))
      : legacyTransitOverlays?.flatMap(overlay => overlay.coords) ?? getSavedRoutePathCoords(route, routeLegs);
  const storedOverlays = parseStoredPathOverlays(route);
  const walkingMarkerPaths: WalkingMarkerPath[] = [];
  let pathOverlays: TmapPathOverlay[];

  if (routeOption?.mode === 'TRANSIT' && routeLegs.length) {
    const assignments = getStoredTransitOverlayAssignments(
      storedOverlays,
      routeLegs,
    );
    const storedOverlayIndexByLeg = new Map(
      [...assignments].map(([overlayIndex, legIndex]) => [
        legIndex,
        overlayIndex,
      ]),
    );
    const adoptedBaseCoordsByLeg = new Map<number, TmapLatLng[]>();
    const baseOverlays = routeLegs.flatMap(
      (leg, legIndex): TmapPathOverlay[] => {
        const walking = leg.kind === 'WALK' ? guidanceWalkingPaths?.get(legIndex) : undefined;
        // Never resurrect a malformed persisted WALK overlay after its leg
        // geometry has been repaired for this presentation.
        const storedOverlayIndex =
          leg !== storedRouteLegs[legIndex]
            ? undefined
            : storedOverlayIndexByLeg.get(legIndex);
        const storedOverlay =
          typeof storedOverlayIndex === 'number'
            ? storedOverlays[storedOverlayIndex]
            : undefined;
        const baseOverlay = storedOverlay
          ? styleStoredTransitOverlay(
              storedOverlay,
              mapZoom,
              leg,
              legIndex,
              focusedLegIndex,
            )
          : buildTransitLegOverlay(leg, legIndex, mapZoom, focusedLegIndex);
        // Style a separate path, not a relabelled saved leg. Even missing saved WALK geometry
        // may render the server-owned path without manufacturing ODsay exactness/evidence.
        const overlay = walking ? { ...(baseOverlay ?? styleStoredTransitOverlay({
          id: `guidance-server-walk-${legIndex}`, coords: walking,
        }, mapZoom, leg, legIndex, focusedLegIndex)), id: `guidance-server-walk-${legIndex}`, coords: walking } : baseOverlay;
        if (!overlay) return [];
        adoptedBaseCoordsByLeg.set(legIndex, overlay.coords);
        if (leg.kind === 'WALK' && (walking || isTrustedStoredWalkGeometrySource(leg.pathGeometrySource) ||
            typeof storedOverlayIndex === 'number' && isTrustedStoredWalkGeometrySource(storedOverlays[storedOverlayIndex].geometrySource))) {
          walkingMarkerPaths.push({ id: overlay.id, coords: overlay.coords, legIndex });
        }
        return [overlay];
      },
    );
    const accessLinks =
      assignments.size > 0
        ? storedOverlays.flatMap((overlay): TmapPathOverlay[] => {
            if (!isValidStoredTransitAccessLink(overlay, routeLegs)) return [];
            const styled = styleStoredTransitOverlay(overlay, mapZoom);
            return styled ? [styled] : [];
          })
        : [];
    const explicitRootPath = canUseAggregatePath(routeLegs, guidanceWalkingPaths)
      ? getExplicitSavedRouteRootPathCoords(route)
      : [];
    const fallbackOverlay =
      explicitRootPath.length >= 2
        ? {
            ...styleNonTransitOverlay(
              routeOption,
              {
                id: 'saved-route-transit-fallback',
                coords: explicitRootPath,
              },
              mapZoom,
              false,
            ),
            opacity: 0.7,
            nativeDirection: false,
            nativeDirectionColor: undefined,
            nativeDirectionOpacity: undefined,
            zIndex: 20,
          }
        : undefined;
    pathOverlays = [
      ...(fallbackOverlay ? [fallbackOverlay] : []),
      ...baseOverlays,
      ...accessLinks,
    ];
    const focused = buildFocusedLegOverlay(
      routeLegs,
      focusedLegIndex,
      mapZoom,
      typeof focusedLegIndex === 'number'
        ? adoptedBaseCoordsByLeg.get(focusedLegIndex)
        : undefined,
    );
    if (focused) pathOverlays = [...pathOverlays, focused];
    if (isDark) {
      pathOverlays = pathOverlays.map(overlay =>
        applyTransitRouteThemeToOverlay(overlay, mapZoom, 'dark'),
      );
    }
  } else if (legacyTransitOverlays) {
    pathOverlays = legacyTransitOverlays;
  } else if (storedOverlays.length && routeOption) {
    // 저장본에서는 경로 geometry와 안정적인 id만 복원한다. 선 색상·폭·점선·casing·
    // 방향 표시는 현재 줌/모드/테마 정책으로 다시 계산해 구형 presentation이 살아나지 않게 한다.
    pathOverlays = storedOverlays.map(overlay =>
      styleNonTransitOverlay(routeOption, overlay, mapZoom, isDark),
    );
  } else if (storedOverlays.length) {
    // 모드를 판별할 수 없는 비정상 구형 데이터는 geometry와 기존 선 표현을 유지하되,
    // 다크 지도에서 라이트 casing이 남지 않도록 최소한의 테마만 적용한다.
    pathOverlays = isDark
      ? storedOverlays.map(overlay =>
          applyTransitRouteThemeToOverlay(overlay, mapZoom, 'dark'),
        )
      : storedOverlays;
  } else if (!routeOption && routeInfo) {
    pathOverlays = buildRouteInfoPathOverlays(routeInfo, mapZoom, isDark);
  } else {
    pathOverlays = buildNonTransitOverlays(
      routeOption,
      pathCoords,
      mapZoom,
      isDark,
    );
  }

  const markers = buildRouteMarkers(
    routeOption,
    routeLegs,
    origin,
    destination,
    mapZoom,
    selectedTransitStop,
  );
  if (routeOption?.mode === 'WALK' && routeOption.source === 'api' && pathOverlays[0]) {
    walkingMarkerPaths.push(pathOverlays[0]);
  }
  markers.push(...buildWalkingRouteMarkers(walkingMarkerPaths, markers, mapZoom));
  const fitCoords = getSavedRouteFitCoords(route, origin, destination, guidanceWalkingPaths);

  return {
    routeOption,
    routeLegs,
    pathCoords,
    pathOverlays,
    markers,
    fitCoords,
  };
}

/** 저장 상세 지도에서 실제 안내선으로 그릴 수 있는 geometry가 있는지 확인한다. */
export function hasRenderableSavedRouteGeometry(
  route: unknown,
  origin?: Place,
  destination?: Place,
) {
  try {
    return buildSavedRouteMapPresentation({
      route,
      origin,
      destination,
      mapZoom: 13,
      isDark: false,
    }).pathOverlays.some(overlay => overlay.coords.length >= 2);
  } catch {
    return false;
  }
}
