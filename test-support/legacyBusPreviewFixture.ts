import type { RouteAlternativeOption, TransitBusPreview } from "../src/modules/map/tmapApiCore";
import type { Place } from "../src/modules/schedule/types";

type TimetableRequestTime =
    | { targetArrivalAt: string; requestedDepartureAt?: never }
    | { requestedDepartureAt: string; targetArrivalAt?: never };

export function buildOdsayBusPreviewInput(
    option: RouteAlternativeOption, timing: TimetableRequestTime, origin?: Place, destination?: Place,
) {
    const now = Date.now();
    const anchor = Date.parse(timing.targetArrivalAt ?? timing.requestedDepartureAt);
    if (option.mode !== "TRANSIT" || option.provider !== "odsay" || option.intercityJourney ||
        option.transitDepartureTimeSource === "next_service_search" || option.transitServiceState === "not_operating" ||
        !Number.isFinite(anchor) || anchor <= now ||
        typeof origin?.lat !== "number" || typeof origin.lng !== "number" ||
        typeof destination?.lat !== "number" || typeof destination.lng !== "number") return undefined;
    const rides = (option.transitLegs ?? []).filter(leg => leg.kind !== "WALK");
    if (rides.length < 1 || rides.length > 2 || rides.some(leg =>
        leg.kind !== "BUS" || !leg.providerRouteId || !leg.startID || !leg.endID)) return undefined;
    const estimate = Number.isFinite(option.minutes) ? option.minutes! : 10;
    const horizonMinutes = timing.requestedDepartureAt ? 20 : rides.length === 2 ? Math.min(90, estimate + 20) : 30;
    if (anchor > now + horizonMinutes * 60_000) return undefined;
    const ride = rides[0];
    return {
        startX: origin.lng, startY: origin.lat, endX: destination.lng, endY: destination.lat, ...timing,
        alternateProviderRouteId: ride.alternateBusLines?.find(line =>
            line.providerRouteId !== ride.providerRouteId && /^[1-9][0-9]{8}$/.test(line.localRouteId),
        )?.providerRouteId,
        route: { provider: "odsay", transitLegs: rides.map(leg => ({
            kind: "BUS", providerRouteId: leg.providerRouteId, lineName: leg.lineName,
            startID: leg.startID, endID: leg.endID, startName: leg.startName, endName: leg.endName,
            directionCode: leg.directionCode, directionName: leg.directionName,
        })) },
    };
}

export function applyOdsayBusPreview(option: RouteAlternativeOption, preview: TransitBusPreview): RouteAlternativeOption {
    const legs = option.transitLegs ?? [];
    const bus = legs.find(leg => leg.kind === "BUS");
    if (!bus) return option;
    if (bus.providerRouteId === preview.providerRouteId) return { ...option, odsayBusPreview: preview };
    const line = bus.alternateBusLines?.find(alternate => alternate.providerRouteId === preview.providerRouteId);
    if (!line) return option;
    const evidence = bus.navigationEvidence;
    const selected = {
        ...bus, ...line, alternateBusLines: undefined,
        label: ["버스", line.lineName, bus.durationMinutes ? `${bus.durationMinutes}분` : undefined].filter(Boolean).join(" · "),
        navigationEvidence: evidence && { ...evidence, busIdentifiers: {
            ...evidence.busIdentifiers, localRouteId: line.localRouteId,
            routeCityCode: line.routeCityCode, routeProviderCode: line.routeProviderCode,
        } },
    };
    const transitLegs = legs.map(leg => leg === bus ? selected : leg);
    return { ...option, odsayBusPreview: preview, transitLegs,
        transitModeSummary: transitLegs.filter(leg => leg.kind === "BUS").map(leg => leg.lineName).filter(Boolean).join(" → "),
        stepSummary: transitLegs.map(leg => leg.label).join(" → ") };
}
