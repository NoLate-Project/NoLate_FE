import type { IntercityService, IntercityStop, TimetableStatus } from "../../api/intercityTimetable";

export function isKtxService(name?: string | null): boolean {
    return /(?:^|[^A-Z])KTX(?:$|[^A-Z])/iu.test(name ?? '');
}

export const trainBookingGrades = [
    { id: 'all', label: '전체' },
    { id: 'ktx', label: 'KTX' },
    { id: 'saemaeul', label: '새마을·ITX' },
    { id: 'mugunghwa', label: '무궁화' },
    { id: 'cheongchun', label: 'ITX-청춘' },
] as const;
export type TrainBookingGrade = typeof trainBookingGrades[number]['id'];

export function matchesTrainBookingGrade(filter: TrainBookingGrade, grade?: string | null): boolean {
    if (filter === 'all') return true;
    if (filter === 'ktx') return isKtxService(grade);
    if (filter === 'saemaeul') return /새마을|(?:ITX[\s-]*)?마음/iu.test(grade ?? '');
    if (filter === 'mugunghwa') return grade?.includes('무궁화') ?? false;
    return grade?.includes('청춘') ?? false;
}

export function koreaServiceDate(date: Date): string {
    return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function isServiceDate(value: string): boolean {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00+09:00`))
        && koreaServiceDate(new Date(`${value}T00:00:00+09:00`)) === value;
}
/** API times carry a Korea offset; use their explicit wall time, independent of device timezone. */
export function serviceTime(value: string): string { return value.slice(11, 16); }
export function serviceTimeRange(service: { departureAt: string; arrivalAt: string }): string {
    const { departureAt, arrivalAt } = service;
    const arrivalDate = arrivalAt.slice(0, 10) === departureAt.slice(0, 10) ? "" : arrivalAt.slice(5, 10) + " ";
    return `${serviceTime(departureAt)} → ${arrivalDate}${serviceTime(arrivalAt)}`;
}

export function trainStationLabel(name: string): string {
    return /역(?:\s*[\[(（].*[\])）])?$/u.test(name) ? name : `${name}역`;
}

export function formatIntercityServiceDetails(service: Pick<IntercityService, 'grade' | 'trainNumber'>) {
    return [service.grade, service.trainNumber && `${service.trainNumber}편`].filter(Boolean).join(' · ');
}

export function nameIntercityServiceStations(service: IntercityService, departure: IntercityStop, arrival: IntercityStop): IntercityService {
    return {
        ...service,
        departureName: service.departureId === departure.id && service.departureName === departure.id ? departure.name : service.departureName,
        arrivalName: service.arrivalId === arrival.id && service.arrivalName === arrival.id ? arrival.name : service.arrivalName,
    };
}

export function selectTrainPreviewServices(items: readonly IntercityService[], earliest: number, deadline?: number, ktxOnly = false): IntercityService | undefined {
    const future = items.filter(item => {
        const departsAt = Date.parse(item.departureAt);
        const arrivesAt = Date.parse(item.arrivalAt);
        return item.kind === 'TRAIN' && departsAt >= earliest && arrivesAt > departsAt && (!ktxOnly || isKtxService(item.grade));
    }).sort((a, b) => Date.parse(a.departureAt) - Date.parse(b.departureAt));
    const onTime = deadline === undefined ? [] : future.filter(item => Date.parse(item.arrivalAt) <= deadline);
    return onTime.length ? onTime[onTime.length - 1] : future[0];
}
export function isIntercityBufferMinutes(value: number, minimum: 0 | 5): boolean {
    return Number.isInteger(value) && value >= minimum && value <= 120;
}
export function timetableStatusMessage(status: TimetableStatus, message?: string | null): string {
    if (message) return message;
    switch (status) {
        case "NO_SERVICES": return "제공된 운행편이 없습니다. 실제 운행 여부는 예매처에서 확인해 주세요.";
        case "DATE_UNSUPPORTED": return "이 날짜의 시간표는 제공되지 않습니다.";
        case "KEY_MISSING":
        case "ACCESS_DENIED": return "시간표 서비스에 연결할 수 없습니다. 잠시 후 다시 확인해 주세요.";
        case "RATE_LIMITED": return "시간표 조회 한도에 도달했습니다. 잠시 후 다시 확인해 주세요.";
        case "PROVIDER_UNAVAILABLE": return "시간표를 불러오지 못했습니다. 다시 시도해 주세요.";
        default: return "";
    }
}
