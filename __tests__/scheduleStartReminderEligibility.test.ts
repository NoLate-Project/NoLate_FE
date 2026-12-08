import { hasStartReminderRoute } from '../src/modules/schedule/startReminder/eligibility';
const origin = { lat: 37, lng: 127 };
const destination = { lat: 38, lng: 127 };
test('장소만 있으면 일반 알림을 사용할 수 있다', () => {
    expect(hasStartReminderRoute({ destination })).toBe(false);
    expect(hasStartReminderRoute({ origin, destination, travelMode: 'CAR' })).toBe(false);
});
test('기존 출발 작업이 있는 JSON 이전 형식의 개인 이동 계획도 제외한다', () => {
    expect(hasStartReminderRoute({ origin, destination, travelMode: 'CAR', travelMinutes: 30 })).toBe(true);
});
test('출발 알림 on off와 관계없이 저장한 실제 계획을 제외한다', () => {
    expect(hasStartReminderRoute({ origin, destination, route: { departureAlarmOnly: true } })).toBe(true);
    expect(hasStartReminderRoute({ origin, destination: { lat: 999, lng: 127 }, route: { departureAlarmOnly: true } })).toBe(false);
});
