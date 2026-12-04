import { selectTrainPreviewServices, isServiceDate, koreaServiceDate, serviceTime, timetableStatusMessage } from '../src/modules/schedule/intercityTimetableModel';
import type { IntercityService } from '../src/api/intercityTimetable';

describe('intercity timetable presentation', () => {
  it('uses the Korea service date across UTC midnight', () => {
    expect(koreaServiceDate(new Date('2026-10-12T15:00:00Z'))).toBe('2026-10-13');
    expect(koreaServiceDate(new Date('2026-10-12T14:59:59Z'))).toBe('2026-10-12');
  });
  it('rejects impossible, unpadded and arbitrary dates', () => {
    for (const invalid of ['2026-02-30', '2026-13-01', '2026-1-01', '', 'next week']) expect(isServiceDate(invalid)).toBe(false);
    expect(isServiceDate('2028-02-29')).toBe(true);
  });
  it('keeps the provider wall time independent of the device timezone', () => {
    expect(serviceTime('2026-10-13T00:15+09:00')).toBe('00:15');
  });
  it('distinguishes no service, unsupported dates and quota exhaustion', () => {
    expect(timetableStatusMessage('NO_SERVICES')).toContain('제공된 운행편이 없습니다');
    expect(timetableStatusMessage('RATE_LIMITED')).toContain('한도');
    expect(timetableStatusMessage('DATE_UNSUPPORTED', '당일만 제공')).toBe('당일만 제공');
    expect(timetableStatusMessage('PROVIDER_UNAVAILABLE')).not.toEqual(timetableStatusMessage('NO_SERVICES'));
  });
  it('previews a future train closest to the scheduled arrival and respects KTX-only routes', () => {
    const train = (id: string, departure: string, arrival: string, grade = 'KTX'): IntercityService => ({
      id, grade, kind: 'TRAIN', departureId: 'NAT1', arrivalId: 'NAT2', departureName: '서울', arrivalName: '부산',
      departureAt: `2099-01-01T${departure}+09:00`, arrivalAt: `2099-01-01T${arrival}+09:00`,
      serviceDate: '2099-01-01', timingBasis: 'TIMETABLE', bookingStatus: 'UNCONFIRMED',
    });
    const now = Date.parse('2099-01-01T09:00+09:00');
    const deadline = Date.parse('2099-01-01T14:00+09:00');
    const early = train('early', '09:30', '12:00');
    const best = train('best', '11:00', '13:30');
    const srt = train('srt', '11:15', '13:45', 'SRT');
    const late = train('late', '12:15', '14:30');
    const departed = train('departed', '08:00', '10:30');
    expect(selectTrainPreviewServices([late, early, departed, best, srt], now, deadline, true)?.id).toBe('best');
    expect(selectTrainPreviewServices([early, best, srt], now, deadline)?.id).toBe('srt');
    expect(selectTrainPreviewServices([late, departed], now, deadline)?.id).toBe('late');
    expect(selectTrainPreviewServices([departed], now, deadline)).toBeUndefined();
  });
});
