import { isWgs84Coordinate } from '../map/tmapApiCore';
import { canManagePresentedSchedule } from './schedulePermissions';
import type { Place, ScheduleItem } from './types';

type MapPoint = Place & { lat: number; lng: number };
export type ExternalMapRoute = { origin: MapPoint; destination: MapPoint; mode: 'CAR' | 'TRANSIT' };
export type ExternalMapApp = 'naver' | 'kakao' | 'tmap' | 'google';

export const mapAppNames = { naver: '네이버지도', kakao: '카카오맵', tmap: '티맵', google: '구글 지도' } as const;

export function mapPlaceLabel(place: MapPoint, fallback?: string): string {
  return place.name?.trim() || place.address?.trim() || fallback || `${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`;
}

function hasCoordinates(place?: Place | null): place is MapPoint {
  return typeof place?.lat === 'number' && typeof place.lng === 'number' && isWgs84Coordinate(place.lat, place.lng);
}

export function getExternalMapRoute(item: ScheduleItem, memberId: number | null | undefined): ExternalMapRoute | null {
  const plan = item.myTravelPlan;
  if (item.routeSetupRequired || memberId == null || (plan && plan.memberId !== memberId)) return null;
  const ownSchedule = canManagePresentedSchedule(item, memberId);
  const mode = plan?.travelMode ?? (ownSchedule ? item.travelMode : undefined);
  const origin = plan?.origin ?? (ownSchedule ? item.origin : undefined);
  const destination = plan?.destination ?? (ownSchedule ? item.destination : undefined);
  if ((mode !== 'CAR' && mode !== 'TRANSIT') || !hasCoordinates(origin) || !hasCoordinates(destination)) return null;
  return { origin, destination, mode };
}

export function mapAppsForRoute(mode: ExternalMapRoute['mode']): ExternalMapApp[] {
  return mode === 'CAR' ? ['naver', 'kakao', 'tmap', 'google'] : ['naver', 'kakao', 'google'];
}

export function externalMapLinks(app: ExternalMapApp, { mode, origin, destination }: ExternalMapRoute,
  platform: string, applicationId: string): string[] {
  const start = encodeURIComponent(mapPlaceLabel(origin, '출발지'));
  const end = encodeURIComponent(mapPlaceLabel(destination, '도착지'));
  const from = `${origin.lat},${origin.lng}`;
  const to = `${destination.lat},${destination.lng}`;
  const car = mode === 'CAR';
  switch (app) {
    case 'naver':
      return [`nmap://route/${car ? 'car' : 'public'}?slat=${origin.lat}&slng=${origin.lng}&sname=${start}&dlat=${destination.lat}&dlng=${destination.lng}&dname=${end}&appname=${encodeURIComponent(applicationId)}`];
    case 'kakao': {
      const route = `route?sp=${from}&ep=${to}&by=${car ? 'car' : 'publictransit'}`;
      return [`kakaomap://${route}`, `https://m.map.kakao.com/scheme/${route}`];
    }
    case 'tmap':
      if (!car) return [];
      return platform === 'android'
        ? [`tmap://route?startx=${origin.lng}&starty=${origin.lat}&startname=${start}&goalx=${destination.lng}&goaly=${destination.lat}&goalname=${end}`]
        : [`tmap://route?rStName=${start}&rStX=${origin.lng}&rStY=${origin.lat}&rGoName=${end}&rGoX=${destination.lng}&rGoY=${destination.lat}`];
    case 'google':
      return [`https://www.google.com/maps/dir/?api=1&origin=${from}&destination=${to}&travelmode=${car ? 'driving' : 'transit'}`];
  }
}
