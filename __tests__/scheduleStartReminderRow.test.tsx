jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/ui/LoadingIndicator', () => () => null);
import React from 'react';
import { AppState } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import ScheduleStartReminderRow from '../src/modules/schedule/components/form/ScheduleStartReminderRow';
import { ThemeProvider } from '../src/modules/theme/ThemeContext';
import { openStartReminderSettings, requestStartReminderPermission, startReminderGateway } from '../src/modules/schedule/startReminder/gateway';

jest.mock('../src/modules/schedule/startReminder/gateway', () => ({
    requestStartReminderPermission: jest.fn().mockResolvedValue(true), openStartReminderSettings: jest.fn().mockResolvedValue(undefined),
    startReminderGateway: { permitted: jest.fn() },
}));
let renderer: ReactTestRenderer;
const change = jest.fn();
beforeEach(() => { jest.clearAllMocks(); jest.mocked(requestStartReminderPermission).mockResolvedValue(true); });
afterEach(async () => { await act(async () => renderer?.unmount()); });
async function render(props: Partial<React.ComponentProps<typeof ScheduleStartReminderRow>> = {}) {
    await act(async () => { renderer = TestRenderer.create(<ThemeProvider><ScheduleStartReminderRow value={null} onChange={change} {...props} /></ThemeProvider>); });
}
test('기본값은 없음이며 선택 목록의 한 값만 초안으로 반영한다', async () => {
    await render();
    await act(async () => renderer.root.findByProps({ testID: 'schedule-start-reminder' }).props.onPress());
    const options = renderer.root.findAll(node => node.props.accessibilityRole === 'radio' && typeof node.props.onPress === 'function');
    expect(options).toHaveLength(7);
    await act(async () => renderer.root.findByProps({ accessibilityRole: 'radio', accessibilityLabel: '10분 전' }).props.onPress());
    expect(change).toHaveBeenCalledWith(10);
    expect(requestStartReminderPermission).toHaveBeenCalledTimes(1);
});
test('없음을 고르면 알림 권한을 요청하지 않는다', async () => {
    await render({ value: 10 });
    await act(async () => renderer.root.findByProps({ testID: 'schedule-start-reminder' }).props.onPress());
    await act(async () => renderer.root.findByProps({ accessibilityRole: 'radio', accessibilityLabel: '없음' }).props.onPress());
    expect(change).toHaveBeenCalledWith(null);
    expect(requestStartReminderPermission).not.toHaveBeenCalled();
});
test('권한 거절 시 선택을 보존하고 설정 복구를 제공한다', async () => {
    jest.mocked(requestStartReminderPermission).mockResolvedValue(false);
    await render({ value: 10 });
    await act(async () => renderer.root.findByProps({ testID: 'schedule-start-reminder' }).props.onPress());
    await act(async () => renderer.root.findByProps({ accessibilityRole: 'radio', accessibilityLabel: '5분 전' }).props.onPress());
    expect(change).toHaveBeenCalledWith(5);
    expect(renderer.root.findByProps({ children: '설정에서 허용' })).toBeTruthy();
    expect(renderer.root.findAllByProps({ children: '이 기기의 알림 설정을 확인해 주세요.' })).toHaveLength(0);
});
test('일정 알림도 설정에서 허용하고 돌아오면 선택을 유지하고 안내를 닫는다', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    try {
        jest.mocked(requestStartReminderPermission).mockResolvedValue(false);
        jest.mocked(startReminderGateway.permitted).mockResolvedValue(true);
        await render({ value: 5 });
        await act(async () => renderer.root.findByProps({ testID: 'schedule-start-reminder' }).props.onPress());
        await act(async () => renderer.root.findByProps({ accessibilityRole: 'radio', accessibilityLabel: '5분 전' }).props.onPress());
        expect(openStartReminderSettings).not.toHaveBeenCalled();
        const notice = renderer.root.findByProps({ accessibilityLabel: '일정 알림 설정 열기' });
        await act(async () => notice.props.onPress());
        expect(openStartReminderSettings).toHaveBeenCalledTimes(1);
        const onChange = listen.mock.calls.filter(([event]) => event === 'change').at(-1)![1];
        await act(async () => onChange('active'));
        expect(renderer.root.findAllByProps({ children: '설정에서 허용' })).toHaveLength(0);
        expect(change).toHaveBeenCalledTimes(1);
        expect(change).toHaveBeenCalledWith(5);
    } finally { listen.mockRestore(); }
});
test('시각 미확정이면 선택할 수 없고 경로가 있으면 행을 숨긴다', async () => {
    await render({ disabled: true });
    expect(renderer.root.findByProps({ testID: 'schedule-start-reminder' }).props.disabled).toBe(true);
    await act(async () => renderer.update(<ThemeProvider><ScheduleStartReminderRow visible={false} value={10} onChange={change} /></ThemeProvider>));
    expect(renderer.root.findAllByProps({ testID: 'schedule-start-reminder' })).toHaveLength(0);
});
