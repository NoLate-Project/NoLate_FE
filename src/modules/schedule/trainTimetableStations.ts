import { getIntercityCities, getIntercityServices, getIntercityStops, type IntercityCity, type IntercityService, type TimetablePage } from '../../api/intercityTimetable';
import { reverseGeocodeToAddress } from '../map/tmapApi';
import type { RoutePathCoord, TransitLegDetail } from '../map/tmapApiCore';
import { nameIntercityServiceStations } from './intercityTimetableModel';

function stationKey(name: string) {
    return name.replace(/\s*[\[(（][^\])）]*[\])）]\s*$/u, '')
        .replace(/\s+/gu, '').replace(/역$/u, '');
}

function regionKey(name: string) {
    return name.replace(/(?:특별자치도|특별자치시|특별시|광역시|도)$/u, '')
        .replace(/^전라/u, '전').replace(/^경상/u, '경').replace(/^충청/u, '충');
}

/** Resolve a route station to the public timetable's own ID. */
async function findTrainTimetableStation(
    name: string,
    coord: RoutePathCoord,
    cities: readonly IntercityCity[],
) {
    const query = stationKey(name);
    if (!query || !Number.isFinite(coord.lat) || !Number.isFinite(coord.lng)) return undefined;
    const address = await reverseGeocodeToAddress(coord.lat, coord.lng);
    const regions = address?.split(/[\s,]+/u).map(regionKey) ?? [];
    const matchingCities = cities.filter(city => regions.includes(regionKey(city.name)));
    if (matchingCities.length !== 1) return undefined;
    const [city] = matchingCities;
    const stops = await getIntercityStops({ kind: 'TRAIN', cityCode: city.code, query });
    if (stops.status !== 'AVAILABLE' || stops.hasMore) return undefined;
    const exact = stops.items.filter(stop => stationKey(stop.name) === query);
    if (exact.length === 1) return { stop: exact[0], city, query };
}

export async function resolveTrainTimetableStations(leg: TransitLegDetail) {
    const result = await getIntercityCities('TRAIN');
    if (result.status !== 'AVAILABLE') return { status: result.status, cities: result.items };
    const resolve = (name?: string, coord?: RoutePathCoord) =>
        name && coord ? findTrainTimetableStation(name, coord, result.items).catch(() => undefined) : undefined;
    const [departure, arrival] = await Promise.all([
        resolve(leg.startName, leg.startCoord),
        resolve(leg.endName, leg.endCoord),
    ]);
    return { status: result.status, cities: result.items, departure, arrival };
}

export type TrainTimetableQuery = {
    date: string;
    stations: Awaited<ReturnType<typeof resolveTrainTimetableStations>>;
    services?: TimetablePage<IntercityService>;
};

export async function loadTrainTimetableQuery(leg: TransitLegDetail, date: string): Promise<TrainTimetableQuery | undefined> {
    let query: TrainTimetableQuery | undefined;
    try {
        const stations = await resolveTrainTimetableStations(leg);
        query = { date, stations };
        const departure = stations.departure?.stop;
        const arrival = stations.arrival?.stop;
        if (departure && arrival && departure.id !== arrival.id) {
            const page = await getIntercityServices({ kind: 'TRAIN', departureId: departure.id, arrivalId: arrival.id, date, page: 1 });
            query.services = { ...page, items: page.items.map(item => nameIntercityServiceStations(item, departure, arrival)) };
        }
    } catch {
        // The full timetable can retry or use manual station selection.
    }
    return query;
}
