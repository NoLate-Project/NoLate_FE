import suseoBusan from "./railData/suseo-busan.json";
import { hasRailLineGeometry, routeCoordDistanceMeters } from "./transitRouteGeometry";
import type { RoutePathCoord, TransitLegDetail } from "./tmapApi";

const SUSEO_TO_BUSAN = suseoBusan.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
const BUSAN_TO_SUSEO = [...SUSEO_TO_BUSAN].reverse();
const SUSEO = SUSEO_TO_BUSAN[0];
const BUSAN = BUSAN_TO_SUSEO[0];

function matchesStation(name: string | undefined, coordinate: RoutePathCoord, station: string, track: RoutePathCoord) {
    const normalized = name?.trim().replace(/역$/u, "");
    return normalized === station && routeCoordDistanceMeters(coordinate, track) < 450;
}

/** A mapped high-speed corridor used only for display when the itinerary has no shape. */
export function getHighSpeedRailCorridor(leg: TransitLegDetail): RoutePathCoord[] | undefined {
    if (leg.kind !== "TRAIN" || hasRailLineGeometry(leg) || !leg.startCoord || !leg.endCoord) return undefined;
    const service = leg.intercityService?.grade ?? leg.lineName ?? leg.label;
    if (!/^(?:KTX|SRT)(?=$|[\s·-])/iu.test(service?.trim() ?? "")) return undefined;

    if (matchesStation(leg.startName, leg.startCoord, "수서", SUSEO) &&
        matchesStation(leg.endName, leg.endCoord, "부산", BUSAN)) return SUSEO_TO_BUSAN;
    if (matchesStation(leg.startName, leg.startCoord, "부산", BUSAN) &&
        matchesStation(leg.endName, leg.endCoord, "수서", SUSEO)) return BUSAN_TO_SUSEO;
    return undefined;
}
