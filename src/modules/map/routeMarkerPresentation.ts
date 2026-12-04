import type { TmapLatLng, TmapMarker } from './tmapMapViewCore';
import { buildTransitLegInteractionId } from './transitMapInteraction';
import { selectTransitRouteLabelCoordinate } from './transitRouteLabelPlacement';

export type RouteMarkerCoordinate = {
    lat: number;
    lng: number;
};

export type RouteEndpointMarkerPresentation = {
    showLabels: boolean;
    markerScale: number;
    projectedDistancePx?: number;
};

const EARTH_RADIUS_METERS = 6_371_000;
// A full-height pin is about 50 px from cap to tip. The remaining space keeps
// both captions clear when the pins are vertically aligned.
const ENDPOINT_PIN_LABEL_CLEARANCE_PX = 60;
const OVERVIEW_MARKER_SCALE = 0.84;
const OVERVIEW_MARKER_MAX_ZOOM = 12;
const STANDARD_MARKER_SCALE = 0.92;
const DETAIL_MARKER_MIN_ZOOM = 16.5;
export const ROUTE_START_ICON_COLOR = '#1468D4';
export const ROUTE_WALK_ICON_COLOR = '#245AA8';

function metersPerPixel(latitude: number, zoom: number): number {
    return Math.max(0.01, (156_543.03392 * Math.cos(latitude * Math.PI / 180)) / (2 ** zoom));
}

/** Keep a confirmed position readable when the SDK draws route labels over it. */
export function overlapsCurrentLocation(marker: TmapMarker, position: TmapLatLng, zoom: number): boolean {
    const clearance = marker.displayType === 'routeLabel' ? 58 : marker.stationVariant === 'compact' ? 25 : 0;
    return clearance > 0 && distanceMeters(
        { lat: position.latitude, lng: position.longitude },
        { lat: marker.latitude, lng: marker.longitude },
    ) < clearance * metersPerPixel(position.latitude, zoom);
}

function getEndpointMarkerScale(mapZoom: number): number {
    if (!Number.isFinite(mapZoom) || mapZoom <= OVERVIEW_MARKER_MAX_ZOOM) {
        return OVERVIEW_MARKER_SCALE;
    }
    if (mapZoom >= DETAIL_MARKER_MIN_ZOOM) return 1;
    return STANDARD_MARKER_SCALE;
}

function distanceMeters(from: RouteMarkerCoordinate, to: RouteMarkerCoordinate): number {
    const toRadians = Math.PI / 180;
    const startLat = from.lat * toRadians;
    const endLat = to.lat * toRadians;
    const deltaLat = (to.lat - from.lat) * toRadians;
    const deltaLng = (to.lng - from.lng) * toRadians;
    const haversine = (
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(startLat) * Math.cos(endLat) * Math.sin(deltaLng / 2) ** 2
    );
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

/** 저배율에서 두 핀의 텍스트 몸체가 겹칠 때만 작은 핀 형태로 축약한다. */
export function getRouteEndpointMarkerPresentation(
    origin: RouteMarkerCoordinate | undefined,
    destination: RouteMarkerCoordinate | undefined,
    mapZoom: number
): RouteEndpointMarkerPresentation {
    const markerScale = getEndpointMarkerScale(mapZoom);
    if (!origin || !destination || !Number.isFinite(mapZoom)) {
        return { showLabels: true, markerScale };
    }
    const latitude = (origin.lat + destination.lat) / 2;
    const projectedDistancePx = distanceMeters(origin, destination) / metersPerPixel(latitude, mapZoom);
    return {
        showLabels: projectedDistancePx >= ENDPOINT_PIN_LABEL_CLEARANCE_PX * markerScale,
        markerScale,
        projectedDistancePx: Math.round(projectedDistancePx),
    };
}

export type WalkingMarkerPath = {
    id: string;
    coords: TmapLatLng[];
    legIndex?: number;
};

/** Place a walking marker on a drawn path, with room around existing map symbols. */
export function buildWalkingRouteMarkers(
    paths: WalkingMarkerPath[], markers: TmapMarker[], mapZoom: number,
): TmapMarker[] {
    if (!Number.isFinite(mapZoom)) return [];
    const walkingMarkers: TmapMarker[] = [];
    for (const { id, coords, legIndex } of paths) {
        if (coords.length < 2) continue;
        const path = coords.map(point => ({ lat: point.latitude, lng: point.longitude }));
        const coordinate = selectTransitRouteLabelCoordinate(path);
        if (!coordinate) continue;
        const scale = metersPerPixel(coordinate.lat, mapZoom);
        if (distanceMeters(path[0], coordinate) < scale * 9 ||
            distanceMeters(path[path.length - 1], coordinate) < scale * 9) continue;

        const overlapsMarker = (marker: TmapMarker) => {
            const clearance = marker.displayType === 'pin'
                ? coordinate.lat > marker.latitude ? 49 : 26
                : marker.displayType === 'routeLabel' ? 34 : 27;
            return distanceMeters(coordinate, { lat: marker.latitude, lng: marker.longitude }) < clearance * scale;
        };
        if (markers.some(overlapsMarker) || walkingMarkers.some(overlapsMarker)) continue;

        walkingMarkers.push({
            id: `walk-marker-${id}`,
            interactionId: legIndex === undefined ? undefined : buildTransitLegInteractionId(legIndex),
            latitude: coordinate.lat,
            longitude: coordinate.lng,
            displayType: 'station',
            markerStyle: 'walk',
            caption: '도보',
            tintColor: ROUTE_WALK_ICON_COLOR,
            dotSize: 34,
            zIndex: 3500,
        });
    }
    return walkingMarkers;
}
