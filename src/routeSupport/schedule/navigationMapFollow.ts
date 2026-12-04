import { getPaddedBoundsCamera, type MapViewportPadding } from '../../modules/map/routeZoomStyle';
import { projectPointToSegment } from '../../modules/schedule/routePlanner/routeMapCoordinate';

type MapCoord = { latitude: number; longitude: number };
type CameraScale = MapCoord & { zoom: number; metersPerPixel?: number };
export const GUIDANCE_CAMERA_ENTER_MS = 700;
export const GUIDANCE_CAMERA_FOLLOW_MS = 420;
export const GUIDANCE_CAMERA_FOCUS_MS = 520;
const WALK_PITCH = 32;
const MIN_TURN_DEGREES = 18;
const WALK_LOOK_AHEAD_METERS = 18;

function distanceMeters(a: MapCoord, b: MapCoord): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDelta = radians(b.latitude - a.latitude);
  const lngDelta = radians(b.longitude - a.longitude);
  const arc = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lngDelta / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
}

export function shouldMoveFollowingCamera(previous: MapCoord | undefined, next: MapCoord): boolean {
  return !previous || distanceMeters(previous, next) >= 8;
}

export function shouldPauseFollowingCamera(camera: MapCoord, position: MapCoord, now: number, commandUntil: number): boolean {
  return now >= commandUntil && distanceMeters(camera, position) > 45;
}

/** Aim along the authenticated walking path, within the corridor of an accepted fix. */
export function getWalkingRouteBearing(position: MapCoord, path: readonly MapCoord[]): number | undefined {
  let closest: ReturnType<typeof projectPointToSegment> | undefined;
  let nextIndex = 0;
  for (let index = 1; index < path.length; index++) {
    const segment = projectPointToSegment(position, path[index - 1], path[index]);
    if (!closest || segment.distanceMeters < closest.distanceMeters) {
      closest = segment;
      nextIndex = index;
    }
  }
  if (!closest || closest.distanceMeters > 28) return undefined;

  const start = closest.coordinate;
  let end = start;
  let remaining = WALK_LOOK_AHEAD_METERS;
  for (const point of path.slice(nextIndex)) {
    const distance = distanceMeters(end, point);
    if (distance >= remaining) {
      const fraction = remaining / distance;
      end = {
        latitude: end.latitude + (point.latitude - end.latitude) * fraction,
        longitude: end.longitude + (point.longitude - end.longitude) * fraction,
      };
      break;
    }
    end = point;
    remaining -= distance;
  }
  if (distanceMeters(start, end) < 6) return undefined;
  const east = (end.longitude - start.longitude) * Math.cos(start.latitude * Math.PI / 180);
  const north = end.latitude - start.latitude;
  return (Math.atan2(east, north) * 180 / Math.PI + 360) % 360;
}

export function getStableWalkingBearing(next: number | undefined, previous: number | undefined): number | undefined {
  if (next === undefined || previous === undefined) return next ?? previous;
  const turn = Math.abs((next - previous + 540) % 360 - 180);
  return turn >= MIN_TURN_DEGREES ? next : previous;
}

export function getNavigationFollowCamera(
  position: MapCoord,
  viewport: { width: number; height: number; padding: MapViewportPadding },
  walking: boolean,
  bearing: number,
  cameraScaleSample?: CameraScale,
) {
  const { padding, height } = viewport;
  const usableHeight = Math.max(0, height - padding.top - padding.bottom);
  const forwardPadding = walking ? Math.min(usableHeight * 0.30, 132) : 0;
  const zoom = walking ? 17 : 16;
  const target = getPaddedBoundsCamera({
    minLat: position.latitude, maxLat: position.latitude,
    minLng: position.longitude, maxLng: position.longitude,
  }, { ...viewport, padding: { ...padding, top: padding.top + forwardPadding } }, {
    minZoom: zoom, maxZoom: zoom, cameraScaleSample,
  });
  if (!target) return undefined;
  // The padded Mercator center is north-up. Rotate its offset with the camera so
  // the location stays below the center when the user heads east, south, or west.
  const radians = bearing * Math.PI / 180;
  const north = target.latitude - position.latitude;
  const east = (target.longitude - position.longitude) * Math.cos(position.latitude * Math.PI / 180);
  return {
    ...target,
    latitude: position.latitude + north * Math.cos(radians) - east * Math.sin(radians),
    longitude: position.longitude + (north * Math.sin(radians) + east * Math.cos(radians))
      / Math.max(0.01, Math.cos(position.latitude * Math.PI / 180)),
    pitchDegrees: walking ? WALK_PITCH : 0,
    bearingDegrees: bearing,
  };
}
