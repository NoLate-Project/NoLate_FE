import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  activateCalendarScheduleCacheForAuthenticatedAccount,
  CALENDAR_SCHEDULE_CACHE_TEST_CONSTANTS,
  clearPersistedCalendarScheduleCacheForAccount,
  getCalendarScheduleCacheServerRevision,
  hasCalendarScheduleMonthCache,
  prewarmCalendarScheduleCachePersistence,
  readCalendarScheduleCache,
  refreshCalendarScheduleCache,
  setCalendarScheduleCacheServerRevision,
} from '../src/modules/schedule/calendarScheduleCache';
import { getDayTimelineEventMetadata } from '../src/modules/schedule/dayTimelineLayout';
import { getAgendaTravelClock } from '../src/modules/schedule/scheduleTravelClock';
import { getScheduleAlarmEstimate } from '../src/modules/schedule/scheduleAlarmEstimate';
import { getMonthRange } from '../src/modules/schedule/calendarRange';
import type { ScheduleItem } from '../src/modules/schedule/types';

const constants = CALENDAR_SCHEDULE_CACHE_TEST_CONSTANTS!;

function persistedSchedule(): ScheduleItem {
  return {
    id: '101',
    title: '복원할 일정',
    startAt: '2026-08-17T03:00:00.000Z',
    endAt: '2026-08-17T04:00:00.000Z',
    category: { id: '1', title: '개인', color: '#2F80FF' },
    notes: 'disk-cache-secret-note',
    origin: { name: '집', lat: 37.1, lng: 127.1 },
    destination: { name: '회사', lat: 37.2, lng: 127.2 },
    route: { encodedPath: 'disk-cache-secret-route' },
  };
}

describe('account-scoped persistent calendar schedule cache', () => {
  beforeEach(async () => {
    await constants.resetMemory();
    await AsyncStorage.clear();
  });

  afterEach(async () => {
    await constants.resetMemory();
    await AsyncStorage.clear();
  });

  it('restores the signed-in account month and revision after a process restart', async () => {
    const august = getMonthRange('2026-08-01');
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    setCalendarScheduleCacheServerRevision(31);
    await refreshCalendarScheduleCache(
      august.startAt,
      august.endAt,
      jest.fn().mockResolvedValue([persistedSchedule()]),
    );
    await constants.flushPersistence();

    const storageKey = constants.persistedCacheKey(7);
    const raw = await AsyncStorage.getItem(storageKey);
    expect(raw).toContain('복원할 일정');
    expect(raw).not.toContain('disk-cache-secret-note');
    expect(raw).not.toContain('disk-cache-secret-route');
    expect(raw).not.toContain('37.1');

    await constants.resetMemory();
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);

    expect(hasCalendarScheduleMonthCache('2026-08-17')).toBe(true);
    expect(getCalendarScheduleCacheServerRevision()).toBe(31);
    expect(readCalendarScheduleCache(august.startAt, august.endAt).items).toEqual([
      expect.objectContaining({ id: '101', title: '복원할 일정' }),
    ]);
  });

  it('keeps the arrival target when no departure is available, without persisting the route', async () => {
    const august = getMonthRange('2026-08-01');
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    const item = { ...persistedSchedule(), travelMode: 'CAR', notificationEnabled: false,
      route: { departureAlarmOnly: true, arrivalLeadMinutes: 150, path: [1] } };
    await refreshCalendarScheduleCache(august.startAt, august.endAt, jest.fn().mockResolvedValue([item]));
    await constants.flushPersistence();
    await constants.resetMemory();
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    const restored = readCalendarScheduleCache(august.startAt, august.endAt).items[0];
    expect(restored.route).toEqual({ arrivalLeadMinutes: 150 });
    expect(getAgendaTravelClock(restored)).toMatchObject({ label: '도착 목표', clock: '오전 9:30' });
  });

  it('restores the TMAP departure clock and lead without storing route details or a live summary', async () => {
    const august = getMonthRange('2026-08-01');
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    const item = { ...persistedSchedule(), travelMinutes: 40, departAt: '2026-08-17T02:10:17Z',
      route: { departureAlarmOnly: true, departureProvider: 'TMAP', providerCheckedAt: '2026-08-10T22:00:00Z',
        arrivalLeadMinutes: 10, path: [1] },
      departureSummary: { scheduleId: 101, targetArrivalAt: persistedSchedule().startAt,
        recommendedDepartureAt: '2026-08-17T02:01:00Z', travelMinutes: 49 } };
    await refreshCalendarScheduleCache(august.startAt, august.endAt, jest.fn().mockResolvedValue([item]));
    await constants.flushPersistence();
    const raw = (await AsyncStorage.getItem(constants.persistedCacheKey(7)))!;
    expect(raw).not.toContain('providerCheckedAt');
    expect(raw).not.toContain('departureSummary');
    expect(raw).not.toContain('"path"');
    await constants.resetMemory();
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    expect(readCalendarScheduleCache(august.startAt, august.endAt).items[0]).toMatchObject({
      departAt: item.departAt, travelMinutes: 40,
      route: { departureProvider: 'TMAP', arrivalLeadMinutes: 10 },
    });
  });

  it('shows the member’s own departure for a shared appointment before and after restoring the calendar', async () => {
    const august = getMonthRange('2026-08-01');
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    const item: ScheduleItem = { ...persistedSchedule(), notificationEnabled: false,
      myTravelPlan: { scheduleId: 101, memberId: 7, status: 'READY', travelMode: 'CAR', notificationEnabled: true,
        departAt: '2026-08-17T02:10:17.000Z', travelMinutes: 40,
        route: { departureAlarmOnly: true, departureProvider: 'TMAP', arrivalLeadMinutes: 10 } } };
    const timing = { departureAt: item.myTravelPlan!.departAt, travelMinutes: 40 };
    expect(getDayTimelineEventMetadata(item)).toMatchObject({ ...timing, travelMode: 'CAR' });
    expect(getScheduleAlarmEstimate(item)).toMatchObject(timing);
    await refreshCalendarScheduleCache(august.startAt, august.endAt, jest.fn().mockResolvedValue([item]));
    await constants.flushPersistence();
    await constants.resetMemory();
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    const restored = readCalendarScheduleCache(august.startAt, august.endAt).items[0];
    expect(restored.myTravelPlan).toBeUndefined();
    expect(getScheduleAlarmEstimate(restored)).toMatchObject(timing);
    expect(getDayTimelineEventMetadata(restored)).toMatchObject({ ...timing, travelMode: 'CAR' });
  });

  it('never hydrates another account cache and removes the current account cache on cleanup', async () => {
    const august = getMonthRange('2026-08-01');
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    await refreshCalendarScheduleCache(
      august.startAt,
      august.endAt,
      jest.fn().mockResolvedValue([persistedSchedule()]),
    );
    await constants.flushPersistence();

    await activateCalendarScheduleCacheForAuthenticatedAccount(8);
    expect(hasCalendarScheduleMonthCache('2026-08-17')).toBe(false);

    await activateCalendarScheduleCacheForAuthenticatedAccount(7);
    expect(hasCalendarScheduleMonthCache('2026-08-17')).toBe(true);
    await clearPersistedCalendarScheduleCacheForAccount(7);

    expect(await AsyncStorage.getItem(constants.persistedCacheKey(7))).toBeNull();
    expect(hasCalendarScheduleMonthCache('2026-08-17')).toBe(false);
  });

  it('reads the durable cache ahead of route mount and reuses it after auth resolves', async () => {
    const storageKey = constants.persistedCacheKey(7);
    await AsyncStorage.setItem(storageKey, JSON.stringify({
      version: constants.persistedCacheVersion,
      memberId: 7,
      savedAt: Date.now(),
      serverRevision: 12,
      months: [{
        key: '2026-08',
        fetchedAt: Date.now(),
        items: [persistedSchedule()],
      }],
    }));

    await prewarmCalendarScheduleCachePersistence();
    await AsyncStorage.removeItem(storageKey);
    await activateCalendarScheduleCacheForAuthenticatedAccount(7);

    expect(hasCalendarScheduleMonthCache('2026-08-17')).toBe(true);
    expect(getCalendarScheduleCacheServerRevision()).toBe(12);
  });
});
