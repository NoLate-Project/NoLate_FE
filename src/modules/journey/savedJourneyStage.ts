import { automaticRecord, type AutomaticJourneyBinding, type AutomaticJourneySnapshot } from './automaticJourney';
import { journeyDisplayName, journeyRouteUTF8Bytes, type JourneyRouteInput } from './journeyRouteInput';
import { presentSavedJourneyGuidance, type SavedJourneyGuidanceView } from './savedJourneyGuidance';
import { presentSavedJourneyRoutePosition } from './savedJourneyRoutePosition';
import { compactTransitLineLabel, type RouteInfo } from '../schedule/routeInfo';
import { formatTransitForecastClock } from '../schedule/effectiveTransitRoutePresentation';

export type SavedJourneyStage = {
    title: string;
    action: string;
    activeLegIndex: number | null;
    initialWalk?: true;
    subwayBoarding?: true;
};
/** A timetable can supply the next planned instruction. Only the native position can select an active leg. */
function nextTimetableInstruction(input: JourneyRouteInput, route: RouteInfo | undefined,
    nowMs: number, timeZone?: string | null): SavedJourneyStage | undefined {
    if (input.provider !== 'odsay' || route?.provider !== 'odsay' || route.matchedTimeline !== true
        || route.matchedTimelineBasis !== 'TIMETABLE'
        || !(Date.parse(route.departureTime) <= nowMs && nowMs < Date.parse(route.arrivalTime))) return;
    const movements = route.steps.filter(step => step.type !== 'ORIGIN' && step.type !== 'DESTINATION');
    if (movements.length !== input.legs.length || movements.some((step, index) => {
        const leg = input.legs[index];
        if (step.type !== leg.kind || !step.matchedTimeline) return true;
        if (step.type === 'WALK') return false;
        return step.type !== 'SUBWAY' || step.title !== journeyDisplayName(leg.stops[0]?.name)
            || step.alightingName !== journeyDisplayName(leg.stops.at(-1)?.name)
            || compactTransitLineLabel(step.lineName) !== compactTransitLineLabel(leg.display?.lineName ?? undefined);
    })) return;
    const rides = movements.filter(step => step.type === 'SUBWAY');
    if (!rides.length) return;
    for (const [index, ride] of rides.entries()) {
        const timing = ride.matchedTimeline!;
        if (nowMs >= Date.parse(timing.endAt)) continue;
        const boarding = nowMs < Date.parse(timing.startAt);
        const clock = formatTransitForecastClock(boarding ? timing.startAt : timing.endAt, timeZone);
        const stop = boarding ? ride.title : ride.alightingName;
        const line = compactTransitLineLabel(ride.lineName);
        if (!stop || !line || !clock) return;
        const action = boarding ? (index === 0 ? '승차' : '환승') : '하차';
        return { title: `시간표 기준 · ${clock} ${stop} ${action}`, action: `${line} · 탑승 미확인`, activeLegIndex: null };
    }
    const arrival = formatTransitForecastClock(route.arrivalTime, timeZone);
    if (arrival) return { title: `시간표 기준 · ${arrival} 도착 예정`, action: '마지막 도보 · 위치 확인 중', activeLegIndex: null };
}

export function presentSavedJourneyStage(snapshot: AutomaticJourneySnapshot | null, binding: AutomaticJourneyBinding | null,
    input: JourneyRouteInput, now: number, timetable?: RouteInfo, timeZone?: string | null): SavedJourneyStage | null {
    const view = presentSavedJourneyGuidance(snapshot, binding, now);
    if (!view) return null;
    const position = presentSavedJourneyRoutePosition(snapshot, binding, input, now);
    const route = automaticRecord(snapshot?.guidanceRoute);
    const rawLegs = route?.legs;
    const metadataMatches = route && binding
        && ['sessionId', 'scheduleId', 'generation', 'routeRevision', 'routeInputDigest'].every(key => route[key] === binding[key as keyof AutomaticJourneyBinding])
        && Array.isArray(rawLegs) && rawLegs.length === input.legs.length
        && rawLegs.every((raw, index) => { const leg = automaticRecord(raw); return leg?.index === index && leg.kind === input.legs[index].kind; });
    if (!position) {
        if (view.phase === 'READY') {
            const boardingLeg = input.legs[1];
            const stop = metadataMatches && input.legs[0]?.kind === 'WALK' && boardingLeg
                && (boardingLeg.kind === 'SUBWAY' || boardingLeg.kind === 'BUS')
                ? journeyDisplayName(automaticRecord(rawLegs[1])?.boardingStopName) : null;
            if (metadataMatches && stop && stop === journeyDisplayName(boardingLeg?.stops?.[0]?.name)) {
                const length = automaticRecord(rawLegs[0])?.walkingLengthMeters;
                if (boardingLeg.kind === 'SUBWAY' && input.walkingSnapshot && typeof length === 'number' && length > 0 && length < 70) {
                    const line = journeyDisplayName(automaticRecord(rawLegs[1])?.lineName);
                    const label = line && line === journeyDisplayName(boardingLeg.display?.lineName) ? compactTransitLineLabel(line) ?? line : '지하철';
                    return { title: `${stop}에서 ${label} 승차`, action: '승강장으로 이동하세요', activeLegIndex: null, subwayBoarding: true };
                }
                const action = typeof length === 'number' && Number.isFinite(length) && length >= 1 && length <= 100_000
                    ? `첫 구간 도보 약 ${Math.ceil(length / 10) * 10}m` : '승차 지점까지 걸어가세요';
                return { title: `${stop}까지 걷기`, action, activeLegIndex: null, initialWalk: true };
            }
            return { title: '출발 대기', action: '이동하면 출발을 감지합니다', activeLegIndex: null };
        }
        const last = view.lastConfirmedSubway;
        const leg = last && input.legs[last.legIndex];
        if (last && leg?.kind === 'SUBWAY' && leg.stops.length === last.totalStops
            && journeyDisplayName(leg.stops[last.stopIndex]?.name) === last.stopName)
            return { title: `마지막 확인 · ${last.stopName}`,
                action: `현재 위치 재확인 중 · ${now - last.confirmedAt < 60 ? '방금 확인' : `${Math.floor((now-last.confirmedAt)/60)}분 전 확인`}`,
                activeLegIndex: null };
        const lastBus = view.lastConfirmedBus;
        if (lastBus && input.legs[lastBus.legIndex]?.kind === 'BUS') {
            const line = metadataMatches ? journeyDisplayName(automaticRecord(rawLegs[lastBus.legIndex])?.lineName) : null;
            const verified = line && line === journeyDisplayName(input.legs[lastBus.legIndex].display?.lineName) ? line : null;
            return { title: `마지막 확인 · ${verified ?? '버스'}`,
                action: `현재 위치 재확인 중 · ${now - lastBus.confirmedAt < 60 ? '방금 확인' : `${Math.floor((now-lastBus.confirmedAt)/60)}분 전 확인`}`,
                activeLegIndex: null };
        }
        // A walking-corridor rejection should not overwrite a recent, bound
        // transit observation while the provider is between source fixes.
        const riding = snapshot?.ridePhase === 'RIDING' || snapshot?.subwayPhase === 'RIDING';
        if (view.phase === 'UNAVAILABLE' && snapshot?.status === 'ACTIVE' && !riding
            && (snapshot.qualityReason === 'OFF_ROUTE' || snapshot.busReason === 'BUS_OFF_ROUTE')) {
            return { title: '경로 확인 중', action: '경로를 벗어난 것 같아요 · 위치 확인 중', activeLegIndex: null };
        }
        if (metadataMatches && view.phase === 'UNAVAILABLE' && snapshot?.status === 'ACTIVE'
            && snapshot.departureAcknowledged && !snapshot.boardingConfirmed && !riding
            && !binding?.rerouteValidated) {
            const instruction = nextTimetableInstruction(input, timetable, now * 1000, timeZone);
            if (instruction) return instruction;
        }
        return { title: '위치 확인 중', action: '현재 경로와 위치를 확인해 주세요', activeLegIndex: null };
    }
    const i = position.legIndex;
    const busIndex = view.phase === 'RIDING' ? i : i + 1;
    const first = metadataMatches ? automaticRecord(rawLegs[i]) : null;
    const bus = metadataMatches ? automaticRecord(rawLegs[busIndex]) : null;
    const verifiedLineName = (index: number) => {
        const line = metadataMatches && journeyDisplayName(automaticRecord(rawLegs[index])?.lineName);
        return line && line === journeyDisplayName(input.legs[index]?.display?.lineName) ? line : null;
    };
    if (view.phase === 'TRANSFER_WALK') {
        const i=position.legIndex, walk=metadataMatches ? automaticRecord(rawLegs[i]) : null;
        const next=metadataMatches ? automaticRecord(rawLegs[i+1]) : null;
        const name=journeyDisplayName(next?.boardingStopName);
        const verified=name && name === journeyDisplayName(input.legs[i+1]?.stops?.[0]?.name) ? name : null;
        const length=walk?.walkingLengthMeters;
        const remaining=typeof length === 'number' && Number.isFinite(length) && length >= 1 && length <= 10_000
            ? Math.ceil(Math.max(0,length*(1-position.legProgress)-0.000001)/10)*10 : null;
        const walking = remaining === null ? '환승 도보 이동 중'
            : remaining > 0 ? `환승 도보 약 ${remaining}m` : '승차 지점 근처 · 탑승 대기';
        const line = verifiedLineName(i + 1);
        return { title: verified ? `${verified} 환승` : '다음 승차 지점까지',
            action: line ? `${line} 승차 · ${walking}` : walking, activeLegIndex: i };
    }
    if (view.phase === 'FINAL_WALK') {
        const length = metadataMatches ? automaticRecord(rawLegs[i])?.walkingLengthMeters : null;
        const minimum = input.legs[i - 1]?.kind === 'SUBWAY' ? 35 : 70;
        const remaining = typeof length === 'number' && Number.isFinite(length) && length >= minimum && length <= 10_000
            ? Math.ceil(Math.max(0, length * (1 - position.legProgress) - 0.000001) / 10) * 10 : null;
        return { title: '목적지까지', action: remaining === null ? '도보로 이동 중'
            : remaining > 0 ? `도보 약 ${remaining}m` : '목적지 근처 · 위치 확인', activeLegIndex: i };
    }
    if (view.subwaySegment) {
        const segment = view.subwaySegment;
        const remainingStops = segment.totalStops - segment.fromStopIndex - 1;
        const nextLine = verifiedLineName(i + 2);
        const action = remainingStops === 1
            ? nextLine ? `다음 ${segment.toStopName} 하차 · ${nextLine} 환승` : '다음 역에서 내리세요'
            : `다음 ${segment.toStopName} · ${remainingStops}개 역 남음`;
        return {title:`${segment.fromStopName} → ${segment.toStopName}`, action, activeLegIndex:i};
    }
    if (view.phase === 'RIDING') {
        if (view.subway) {
            const nextLine = verifiedLineName(i + 2);
            const { currentStopName, nextStopName, remainingStops } = view.subway;
            const action = remainingStops === 0
                ? nextLine ? `하차 후 ${nextLine} 환승` : '하차역 도착 · 하차 확인 중'
                : remainingStops === 1
                    ? nextLine ? `다음 ${nextStopName} 하차 · ${nextLine} 환승` : `${nextStopName ?? '다음 역'}에서 내리세요`
                    : `다음 ${nextStopName} · ${remainingStops}개 역 남음`;
            return { title: currentStopName, action, activeLegIndex: i };
        }
        if (view.alighting) {
            const name = journeyDisplayName(bus?.alightingStopName);
            const stops = input.legs[busIndex]?.stops;
            const verified = name && name === journeyDisplayName(stops?.[stops.length - 1]?.name) ? name : null;
            return { title: verified ?? '하차 정류장', action: view.alighting.action, activeLegIndex: busIndex };
        }
        const line = journeyDisplayName(bus?.lineName);
        const verifiedName = line && line === journeyDisplayName(input.legs[busIndex]?.display?.lineName) ? line : null;
        const target = journeyDisplayName(bus?.alightingStopName);
        const stops = input.legs[busIndex]?.stops;
        const verifiedTarget = target && target === journeyDisplayName(stops?.[stops.length - 1]?.name) ? target : null;
        return { title: verifiedName ?? '버스 이동 중',
            action: verifiedTarget ? `${verifiedTarget}에서 하차` : '버스로 이동 중', activeLegIndex: busIndex };
    }
    const rawName = bus?.boardingStopName;
    const name = typeof rawName === 'string' && rawName.trim().length > 0 && journeyRouteUTF8Bytes(rawName) <= 256
        && !Array.from(rawName).some(character => { const code = character.codePointAt(0)!; return code <= 31 || code >= 127 && code <= 159; })
        && rawName === input.legs[busIndex]?.stops?.[0]?.name ? rawName.trim() : null;
    if (position.waiting) return { title: name ?? (input.legs[busIndex]?.kind === 'SUBWAY' ? '승차역' : '승차 정류장'),
        action: input.legs[busIndex]?.kind === 'SUBWAY' ? '열차 대기 · 탑승 확인 전' : '버스 대기 · 도착하면 탑승 준비', activeLegIndex: busIndex };
    const length = first?.walkingLengthMeters;
    const remaining = typeof length === 'number' && Number.isFinite(length) && length >= 1 && length <= 100_000
        ? Math.ceil(length * (1 - position.legProgress) / 10) * 10 : null;
    return { title: name ? `${name}까지` : '승차 지점까지', action: remaining === null ? '도보로 이동 중'
        : remaining > 0 ? `도보 약 ${remaining}m` : '승차 지점 근처', activeLegIndex: i };
}

/** Map original indices, never a name match or the user's manually selected/map-inspected row. */
export function savedJourneyTimelineHighlight(stage: SavedJourneyStage | null, input: JourneyRouteInput | null, route: RouteInfo) {
    if (stage?.activeLegIndex == null || !input) return undefined;
    const movements = route.steps.filter(step => !['ORIGIN', 'DESTINATION'].includes(step.type));
    if (movements.length !== input.legs.length || movements.some((step, index) => step.id !== `leg-${index}` || step.type !== input.legs[index].kind)) return undefined;
    return { stepId: `leg-${stage.activeLegIndex}` };
}

/** Show the saved exit near the alighting stop or on the following walking leg. */
export function savedJourneyExitHint(stage: SavedJourneyStage | null, value: SavedJourneyGuidanceView | null,
    input: JourneyRouteInput | null, route: RouteInfo | null | undefined): string | undefined {
    const legIndex = stage?.activeLegIndex;
    if (!input || !route || !value || legIndex == null || !savedJourneyTimelineHighlight(stage, input, route)) return;
    const walking = value.phase === 'FINAL_WALK' || value.phase === 'TRANSFER_WALK';
    const approaching = value.subway ? value.subway.remainingStops <= 1
        : !!value.subwaySegment && value.subwaySegment.totalStops - value.subwaySegment.fromStopIndex === 2;
    if (!walking && !approaching) return;
    const subwayIndex = walking ? legIndex - 1 : legIndex;
    const leg = input.legs[subwayIndex];
    if (leg?.kind !== 'SUBWAY') return;
    const step = route.steps.find(candidate => candidate.id === `leg-${subwayIndex}`);
    const stop = journeyDisplayName(leg.stops.at(-1)?.name);
    const exit = step?.alightingExit?.trim();
    if (!stop || journeyDisplayName(step?.alightingName) !== stop || !exit || !/^[1-9]\d*(?:-[1-9]\d*)?번 출구$/u.test(exit)) return;
    return `${exit}로 나가기`;
}

/** Full display names only; never a name-based route match or boarding evidence. */
export function savedJourneyTimelineNames(input: JourneyRouteInput | null, route: RouteInfo): Record<string, string> {
    if (!input) return {};
    const movements = route.steps.filter(step => !['ORIGIN', 'DESTINATION'].includes(step.type));
    if (movements.length !== input.legs.length || movements.some((step, index) => step.id !== `leg-${index}` || step.type !== input.legs[index].kind)) return {};
    const names: Record<string, string> = {};
    input.legs.forEach(leg => {
        const name = journeyDisplayName(leg.display?.lineName);
        if (name && ['BUS', 'SUBWAY'].includes(leg.kind)) names[`leg-${leg.index}`] = name;
    });
    return names;
}
