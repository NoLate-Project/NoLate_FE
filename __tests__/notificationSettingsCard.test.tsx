import React from "react";
import { actions } from "../src/modules/theme/actions";
import type { ScheduleDepartureStatus } from "../src/api/schedule";
import type { ScheduleItem } from "../src/modules/schedule/types";
import { getScheduleAlarmEstimate } from "../src/modules/schedule/scheduleAlarmEstimate";
import { AppState, Linking, Modal, StyleSheet, Switch, Text } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";

import NotificationSettingsCard from "../src/modules/schedule/components/form/NotificationSettingsCard";
import AlarmSoundSettings from "../src/modules/schedule/components/form/AlarmSoundSettings";
import type { DepartureAlarmCapabilities } from "../src/modules/notification/departureAlarm";

const mockGetCapabilities = jest.fn();
const mockOpenExactAlarmSettings = jest.fn();
const mockOpenFullScreenAlarmSettings = jest.fn();
const mockOpenNotificationSettings = jest.fn();
const mockRequestPushNotificationPermission = jest.fn();
const mockStartAlarmAudio = jest.fn();
const mockStopAlarmAudio = jest.fn();
const mockGetNativeAlarmSound = jest.fn();
const mockSetNativeAlarmSound = jest.fn();
const mockGetLocalAlarmSound = jest.fn();
const mockSetLocalAlarmSound = jest.fn();

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("../src/modules/notification/departureAlarm", () => ({
    getDepartureAlarmCapabilities: (...args: unknown[]) => mockGetCapabilities(...args),
    getNativeNoLateAlarmSoundPreference: (...args: unknown[]) => mockGetNativeAlarmSound(...args),
    openExactAlarmSettings: (...args: unknown[]) => mockOpenExactAlarmSettings(...args),
    openFullScreenAlarmSettings: (...args: unknown[]) => mockOpenFullScreenAlarmSettings(...args),
    openNotificationSettings: (...args: unknown[]) => mockOpenNotificationSettings(...args),
    setNativeNoLateAlarmSoundPreference: (...args: unknown[]) => mockSetNativeAlarmSound(...args),
}));
jest.mock("../src/modules/notification/customAlarmAudio", () => ({
    startNoLateCustomAlarmAudio: (...args: unknown[]) => mockStartAlarmAudio(...args),
}));
jest.mock("../src/modules/notification/customAlarmSounds", () => {
    const sounds = [
        { id: "CHIME", label: "차임" },
        { id: "BELL", label: "벨" },
        { id: "BEEP", label: "비프" },
        { id: "DIGITAL", label: "디지털" },
        { id: "CRYSTAL", label: "크리스털" },
        { id: "KNOCK", label: "노크" },
        { id: "TRIPLE", label: "3연속" },
        { id: "SWEEP", label: "상승 신호" },
        { id: "SIREN", label: "사이렌" },
        { id: "KLAXON", label: "경적" },
    ];
    return {
        NOLATE_ALARM_SOUNDS: sounds,
        DEFAULT_NOLATE_ALARM_SOUND_ID: "CHIME",
        getNoLateAlarmSound: (soundId: string) => sounds.find(sound => sound.id === soundId) ?? sounds[0],
        getNoLateAlarmSoundPreference: (...args: unknown[]) => mockGetLocalAlarmSound(...args),
        setNoLateAlarmSoundPreference: (...args: unknown[]) => mockSetLocalAlarmSound(...args),
    };
});
jest.mock("../src/modules/notification/pushPermission", () => ({
    requestPushPermissionAndRegisterCurrentDevice: (...args: unknown[]) =>
        mockRequestPushNotificationPermission(...args),
}));
jest.mock("../src/modules/theme/ThemeContext", () => ({
    useTheme: () => ({
        mode: "light",
        colors: {
            background: "#FFFFFF",
            surface: "#FFFFFF",
            surface2: "#F7F7F8",
            border: "#DDDDDD",
            inputBorder: "#CCCCCC",
            inputBackground: "#FFFFFF",
            textPrimary: "#111111",
            textSecondary: "#666666",
        },
    }),
}));

const policy = {
    plan: "FREE" as const,
    adsEnabled: false,
    maxSmartSchedulesPerMonth: 5,
    usedSmartSchedulesThisMonth: 0,
    maxNotificationLeadMinutes: 60,
    minNotificationIntervalMinutes: 30,
    minEtaRefreshIntervalMinutes: 20,
};

const iosReady: DepartureAlarmCapabilities = {
    supported: true,
    platform: "ios" as const,
    exactAlarmAuthorized: false,
    fullScreenAuthorized: false,
    notificationAuthorized: true,
    deliveryMode: "timeSensitive" as const,
    alarmKitAuthorization: "notSupported" as const,
    notificationAuthorization: "authorized" as const,
    timeSensitiveAuthorization: "enabled" as const,
    soundAuthorization: "enabled" as const,
};

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(next => {
        resolve = next;
    });
    return { promise, resolve };
}

describe("NotificationSettingsCard NoLate custom alarm", () => {
    let renderer: ReactTestRenderer | undefined;
    let appStateHandler: ((state: string) => void) | undefined;
    let appStateSpy: jest.SpyInstance;
    let linkingSpy: jest.SpyInstance;
    const onAlertModeChange = jest.fn();

    beforeAll(() => {
        (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    });

    beforeEach(() => {
        const handlers = new Set<(state: string) => void>();
        appStateHandler = state => handlers.forEach(handler => handler(state));
        onAlertModeChange.mockReset();
        mockGetCapabilities.mockReset().mockResolvedValue(iosReady);
        mockOpenExactAlarmSettings.mockReset().mockResolvedValue(true);
        mockOpenFullScreenAlarmSettings.mockReset().mockResolvedValue(true);
        mockOpenNotificationSettings.mockReset().mockResolvedValue(true);
        mockStopAlarmAudio.mockReset().mockResolvedValue(undefined);
        mockStartAlarmAudio.mockReset().mockResolvedValue({
            setMuted: jest.fn().mockResolvedValue(undefined),
            stop: mockStopAlarmAudio,
        });
        mockGetNativeAlarmSound.mockReset().mockResolvedValue("CHIME");
        mockSetNativeAlarmSound.mockReset().mockResolvedValue(true);
        mockGetLocalAlarmSound.mockReset().mockResolvedValue("CHIME");
        mockSetLocalAlarmSound.mockReset().mockResolvedValue(undefined);
        mockRequestPushNotificationPermission.mockReset().mockResolvedValue(true);
        appStateSpy = jest.spyOn(AppState, "addEventListener").mockImplementation((_event, handler) => {
            const callback = handler as (state: string) => void;
            handlers.add(callback);
            return { remove: () => { handlers.delete(callback); } };
        });
        linkingSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    });

    afterEach(async () => {
        await act(async () => renderer?.unmount());
        renderer = undefined;
        appStateSpy.mockRestore();
        linkingSpy.mockRestore();
    });

    async function renderCard(alertMode: "STANDARD" | "ALARM", variant: "card" | "flat" = "card",
        overrides: Partial<React.ComponentProps<typeof NotificationSettingsCard>> = {}, openSettings = true) {
        await act(async () => {
            renderer = TestRenderer.create(
                <NotificationSettingsCard
                    variant={variant}
                    routeReady
                    enabled
                    alertMode={alertMode}
                    scheduleId="42"
                    leadMinutes={60}
                    intervalMinutes={20}
                    routeInfo={{
                        id: "route-42",
                        originName: "서울역",
                        destinationName: "강남역",
                        totalDurationMinutes: 36,
                        departureTime: "2026-07-29T02:24:00Z",
                        arrivalTime: "2026-07-29T03:00:00Z",
                        timeBasis: "estimated",
                        steps: [],
                    }}
                    startAt={new Date("2026-07-29T03:00:00Z")}
                    policy={policy}
                    onEnabledChange={jest.fn()}
                    onAlertModeChange={onAlertModeChange}
                    onLeadMinutesChange={jest.fn()}
                    onIntervalMinutesChange={jest.fn()}
                    {...overrides}
                />,
            );
            await Promise.resolve();
            await Promise.resolve();
        });
        if (openSettings) await press("출발 알림 설정");
    }

    test("알림이 접혀 있어도 이동 시각을 보여주고 설정을 눌렀을 때만 방식을 고른다", async () => {
        await renderCard("STANDARD", "flat", { arrivalLeadMinutes: 150 }, false);
        const root = renderer!.root;
        const disclosure = () => root.findByProps({ accessibilityLabel: "출발 알림 설정" });
        expect(disclosure().props.accessibilityState.expanded).toBe(false);
        expect(root.findAllByProps({ accessibilityLabel: "출발 알림 방식" })).toHaveLength(0);
        expect(root.findByProps({ accessibilityLabel: "도착 목표 오전 9:30" })).toBeTruthy();
        expect(root.findAllByProps({ accessibilityLabel: "미리 도착" })).toHaveLength(0);
        expect(root.findByProps({ accessibilityLabel: "예상 출발 오전 8:54" })).toBeTruthy();
        await press("출발 알림 설정");
        expect(root.findByProps({ accessibilityLabel: "출발 알림 방식" })).toBeTruthy();
        await press("출발 알림 설정");
        expect(disclosure().props.accessibilityState.expanded).toBe(false);
    });

    test("이동 요약에서 ‘미리 도착’ 버튼을 누르면 소요시간과 도착 목표가 보인다", async () => {
        await renderCard("STANDARD", "flat", { arrivalLeadMinutes: 150, onArrivalLeadChange: jest.fn() }, false);
        const root = renderer!.root;
        expect(root.findByProps({ children: "오전 8:54" })).toBeTruthy();
        const lead = () => root.findByProps({ accessibilityLabel: "미리 도착" });
        expect(lead().findByProps({ children: "미리 도착" })).toBeTruthy();
        expect(lead().props.accessibilityValue.text).toBe("도착 목표 오전 9:30");
        expect(root.findAllByProps({ children: "도착 목표 오전 9:30" })).toHaveLength(0);
        expect(root.findAllByProps({ children: "이동 약 36분" })).toHaveLength(0);
        await press("미리 도착");
        expect(lead().props.accessibilityState.expanded).toBe(true);
        expect(root.findByProps({ children: "도착 목표 오전 9:30" })).toBeTruthy();
        expect(root.findByProps({ children: "이동 약 36분" })).toBeTruthy();
        await press("미리 도착");
        expect(lead().props.accessibilityState.expanded).toBe(false);
        expect(root.findAllByProps({ children: "도착 목표 오전 9:30" })).toHaveLength(0);
    });

    test("출발을 계산할 수 없으면 도착 목표 한 개를 남긴다", async () => {
        await renderCard("STANDARD", "flat", {
            routeInfo: undefined, arrivalLeadMinutes: 150, onArrivalLeadChange: jest.fn(),
        }, false);
        expect(renderer!.root.findByProps({ children: "도착 목표 오전 9:30" })).toBeTruthy();
        expect(renderer!.root.findAllByProps({ children: "예상 출발" })).toHaveLength(0);
        await press("미리 도착");
        expect(renderer!.root.findByProps({ accessibilityLabel: "5분 늘리기" })).toBeTruthy();
    });

    test("조절이 비활성화되면 여유시간 버튼도 비활성 상태를 알린다", async () => {
        await renderCard("STANDARD", "flat", {
            arrivalDisabled: true, arrivalLeadMinutes: 150, onArrivalLeadChange: jest.fn(),
        }, false);
        const lead = renderer!.root.findByProps({ accessibilityLabel: "미리 도착" });
        expect(lead.props.disabled).toBe(true);
        expect(lead.props.accessibilityState).toMatchObject({ disabled: true, expanded: false });
    });

    test("알림이 꺼져 있어도 전날의 출발과 도착 목표를 구분한다", async () => {
        await renderCard("STANDARD", "card", {
            enabled: false, startAt: new Date(2027, 0, 1, 1), arrivalLeadMinutes: 150,
        }, false);
        expect(renderer!.root.findByProps({ accessibilityLabel: "예상 출발 전날 오후 9:54" })).toBeTruthy();
        expect(renderer!.root.findByProps({ accessibilityLabel: "도착 목표 전날 오후 10:30" })).toBeTruthy();
    });

    test.each([
        ["2026-11-22T10:50:00Z", "오후 6:40", "오후 7:47"],
        ["2026-11-22T11:00:00Z", "오후 6:53", undefined],
    ])("ODsay 알림 시각이 경로와 일정의 도착 기준을 따른다 (%s)", async (start, departure, arrival) => {
        await renderCard("STANDARD", "flat", {
            startAt: new Date(start),
            routePlannedArrivalAt: "2026-11-22T10:50:00Z",
            routeInfo: {
                id: "odsay-test", provider: "odsay", originName: "노원역", destinationName: "신림역",
                timeBasis: "provider_schedule", providerTimeBasis: "timetable",
                departureTime: "2026-11-22T09:40:00Z", arrivalTime: "2026-11-22T10:46:30Z",
                totalDurationMinutes: 67, totalDurationSeconds: 3990, steps: [],
            },
        });
        const summary = renderer!.root.findByProps({ testID: "schedule-travel-times" });
        expect(summary.findByProps({ children: departure })).toBeTruthy();
        if (arrival) expect(summary.findByProps({ accessibilityLabel: `도착 예정 ${arrival}` })).toBeTruthy();
        else expect(summary.findAllByProps({ children: "도착 예정" })).toHaveLength(0);
    });

    test.each(["FREE", "PREMIUM"] as const)(
        "%s도 기존 월 한도를 넘긴 후 출발 알림을 켤 수 있다",
        async plan => {
            const onEnabledChange = jest.fn();
            await act(async () => {
                renderer = TestRenderer.create(
                    <NotificationSettingsCard
                        routeReady
                        enabled={false}
                        alertMode="STANDARD"
                        leadMinutes={120}
                        intervalMinutes={10}
                        policy={{
                            ...policy,
                            plan,
                            maxSmartSchedulesPerMonth: plan === "FREE" ? 5 : 100,
                            usedSmartSchedulesThisMonth: 101,
                        }}
                        onEnabledChange={onEnabledChange}
                        onAlertModeChange={onAlertModeChange}
                        onLeadMinutesChange={jest.fn()}
                        onIntervalMinutesChange={jest.fn()}
                    />,
                );
                await Promise.resolve();
            });

            const toggle = renderer!.root.findByType(Switch);
            expect(toggle.props.disabled).toBe(false);
            await act(async () => toggle.props.onValueChange(true));
            expect(onEnabledChange).toHaveBeenCalledWith(true);
            expect(renderer!.root.findAllByProps({
                children: "이번 달 알림 일정 한도를 사용했어요.",
            })).toHaveLength(0);
        },
    );

    test("푸시 알림과 출발 알람을 한 목록에서 바로 비교하고 선택한다", async () => {
        await renderCard("STANDARD", "flat");

        expect(mockGetCapabilities).toHaveBeenCalledTimes(1);
        expect(
            renderer!.root.findByProps({
                accessibilityLabel: "출발 알림 방식",
            }).props.accessibilityRole,
        ).toBe("radiogroup");
        expect(
            renderer!.root.findByProps({
                accessibilityLabel: "푸시 알림 선택",
            }).props.accessibilityState,
        ).toEqual({ checked: true });
        expect(
            renderer!.root.findByProps({
                accessibilityLabel: "출발 알람 선택",
            }).props.accessibilityState,
        ).toEqual({ checked: false });
        expect(renderer!.root.findByProps({ testID: "notification-alert-mode-disclosure" }).props.accessibilityState.expanded).toBe(true);

        await act(async () => {
            renderer!.root
                .findByProps({
                    accessibilityLabel: "출발 알람 선택",
                })
                .props.onPress();
            renderer!.root
                .findByProps({
                    accessibilityLabel: "푸시 알림 선택",
                })
                .props.onPress();
        });

        expect(onAlertModeChange.mock.calls).toEqual([["ALARM"], ["STANDARD"]]);
    });

    test("푸시 알림도 권한이 없으면 알림 허용과 기기 등록을 바로 요청한다", async () => {
        mockGetCapabilities
            .mockResolvedValueOnce({
                ...iosReady,
                notificationAuthorized: false,
                notificationAuthorization: "notDetermined",
                reason: "NOTIFICATION_PERMISSION_NOT_DETERMINED",
            })
            .mockResolvedValue(iosReady);
        await renderCard("STANDARD", "flat");

        expect(renderer!.root.findByProps({ testID: "notification-permission-notice" })).toBeTruthy();
        expect(renderer!.root.findByProps({ children: "알림 권한이 필요해요" })).toBeTruthy();
        expect(
            renderer!.root.findByProps({
                children: "출발 알림을 받으려면 NoLate 알림을 허용해 주세요.",
            }),
        ).toBeTruthy();

        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "알림 권한이 필요해요, 알림 허용" })
                .props.onPress();
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(mockRequestPushNotificationPermission).toHaveBeenCalledTimes(1);
        expect(renderer!.root.findAllByProps({ testID: "notification-permission-notice" })).toHaveLength(0);
    });

    test("수정 화면은 거부 상태에서 알림 설정으로 바로 이동하고 복귀하면 기기 권한을 다시 확인한다", async () => {
        mockGetCapabilities.mockResolvedValue({ ...iosReady, notificationAuthorized: false, notificationAuthorization: "denied" });
        const onEnabledChange = jest.fn();
        await renderCard("STANDARD", "flat", { inlinePermission: true, onEnabledChange }, false);
        const action = renderer!.root.findByProps({ testID: "notification-permission-action" });
        expect(action.findByProps({ children: "설정에서 허용" })).toBeTruthy();
        expect(renderer!.root.findAllByProps({ children: "알림이 꺼져 있어요" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ accessibilityLabel: "출발 알림 사용" })).toHaveLength(0);
        expect(mockOpenNotificationSettings).not.toHaveBeenCalled();
        await act(async () => { await Promise.all([action.props.onPress(), action.props.onPress()]); });
        expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
        expect(linkingSpy).not.toHaveBeenCalled();
        mockGetCapabilities.mockResolvedValue(iosReady);
        await act(async () => { appStateHandler?.("active"); });
        expect(renderer!.root.findAllByProps({ testID: "notification-permission-action" })).toHaveLength(0);
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.value).toBe(true);
        expect(onEnabledChange).not.toHaveBeenCalled();
    });

    test("알림 전용 설정을 열 수 없으면 앱 설정을 열고 활성화된 뒤에 한 번만 초안을 켠다", async () => {
        mockGetCapabilities.mockResolvedValue({ ...iosReady, notificationAuthorized: false, notificationAuthorization: "denied" });
        mockOpenNotificationSettings.mockRejectedValueOnce(new Error("unavailable"));
        const onEnabledChange = jest.fn();
        await renderCard("STANDARD", "flat", { inlinePermission: true, enabled: false, onEnabledChange }, false);
        await act(async () => { renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.onValueChange(true); });
        expect(linkingSpy).toHaveBeenCalledTimes(1);
        expect(onEnabledChange).not.toHaveBeenCalled();
        mockGetCapabilities.mockResolvedValue(iosReady);
        await act(async () => { appStateHandler?.("active"); });
        await act(async () => { appStateHandler?.("active"); });
        expect(onEnabledChange).toHaveBeenCalledTimes(1);
        expect(onEnabledChange).toHaveBeenCalledWith(true);
    });

    test("첫 요청에서 거절하면 설정으로 강제 이동하지 않고 다음에 직접 열 수 있다", async () => {
        mockGetCapabilities.mockResolvedValueOnce({ ...iosReady, notificationAuthorized: false, notificationAuthorization: "notDetermined" })
            .mockResolvedValue({ ...iosReady, notificationAuthorized: false, notificationAuthorization: "denied" });
        mockRequestPushNotificationPermission.mockResolvedValue(false);
        const onEnabledChange = jest.fn();
        await renderCard("STANDARD", "flat", { inlinePermission: true, onEnabledChange }, false);
        await press("출발 알림 허용");
        expect(mockRequestPushNotificationPermission).toHaveBeenCalledTimes(1);
        expect(mockOpenNotificationSettings).not.toHaveBeenCalled();
        expect(linkingSpy).not.toHaveBeenCalled();
        expect(onEnabledChange).not.toHaveBeenCalled();
        expect(renderer!.root.findByProps({ accessibilityLabel: "NoLate 알림 설정 열기" })).toBeTruthy();
    });

    test("일정 알림을 처음 켤 때는 시스템 요청을 하고 허용된 뒤에만 초안을 켠다", async () => {
        mockGetCapabilities.mockResolvedValueOnce({ ...iosReady, notificationAuthorized: false, notificationAuthorization: "notDetermined" });
        const onEnabledChange = jest.fn();
        await renderCard("STANDARD", "flat", { inlinePermission: true, enabled: false, onEnabledChange }, false);
        const toggle = renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" });
        await act(async () => { toggle.props.onValueChange(true); });
        expect(mockRequestPushNotificationPermission).toHaveBeenCalledTimes(1);
        expect(mockOpenNotificationSettings).not.toHaveBeenCalled();
        expect(onEnabledChange).toHaveBeenCalledWith(true);
    });

    test("꺼진 출발 알림을 켜려고 설정을 열었다가 권한을 주지 않고 돌아오면 초안을 유지한다", async () => {
        mockGetCapabilities.mockResolvedValue({ ...iosReady, notificationAuthorized: false, notificationAuthorization: "denied" });
        const onEnabledChange = jest.fn();
        await renderCard("ALARM", "flat", { inlinePermission: true, enabled: false, onEnabledChange }, false);
        await act(async () => { renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.onValueChange(true); });
        expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
        expect(onEnabledChange).not.toHaveBeenCalled();
        await act(async () => { appStateHandler?.("active"); });
        mockGetCapabilities.mockResolvedValue(iosReady);
        await act(async () => { appStateHandler?.("active"); });
        expect(onEnabledChange).not.toHaveBeenCalled();
    });

    test("권한을 허용하지 않아도 저장된 출발 알림을 끌 수 있다", async () => {
        mockGetCapabilities.mockResolvedValue({ ...iosReady, notificationAuthorized: false, notificationAuthorization: "denied" });
        const onEnabledChange = jest.fn();
        await renderCard("STANDARD", "flat", { inlinePermission: true, onEnabledChange });
        await press("이 일정의 출발 알림 끄기");
        expect(onEnabledChange).toHaveBeenCalledWith(false);
        expect(mockOpenNotificationSettings).not.toHaveBeenCalled();
    });

    test("푸시 알림 권한이 거부됐으면 저장 영향과 설정 경로를 함께 안내한다", async () => {
        mockGetCapabilities.mockResolvedValue({
            ...iosReady,
            notificationAuthorized: false,
            notificationAuthorization: "denied",
            reason: "NOTIFICATION_PERMISSION_REQUIRED",
        });
        await renderCard("STANDARD", "flat");

        expect(renderer!.root.findByProps({ children: "알림이 꺼져 있어요" })).toBeTruthy();
        expect(
            renderer!.root.findByProps({
                children: "일정은 저장되지만 출발 알림은 오지 않아요. 설정에서 NoLate 알림을 켜 주세요.",
            }),
        ).toBeTruthy();

        await act(async () => {
            await renderer!.root
                .findByProps({ accessibilityLabel: "알림이 꺼져 있어요, 설정 열기" })
                .props.onPress();
        });

        expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
        expect(linkingSpy).not.toHaveBeenCalled();
        expect(mockRequestPushNotificationPermission).not.toHaveBeenCalled();
    });

    test("경로 저장 전에는 중복 설명 없이 알림 방식을 선택한다", async () => {
        await renderCard("STANDARD", "card", { routeInfo: undefined });
        const root = renderer!.root;
        expect(root.findByProps({ accessibilityLabel: "출발 알림 방식" })).toBeTruthy();
        for (const copy of ["교통 상황에 따라 권장 출발 시각이 바뀔 수 있어요.", "일정을 저장하면 출발시각을 확인할 수 있어요.", "알림 배너로 알려드려요."]) {
            expect(root.findAllByProps({ children: copy })).toHaveLength(0);
        }
        expect(root.findAllByType(Text).filter(node => node.props.children === "출발 5분 전에 지도 확인 알림을 보내요.")).toHaveLength(1);
        expect(root.findAllByProps({ accessibilityLabel: "추천 알림 설정 적용" })).toHaveLength(0);
    });

    test("계산 방법과 비교용 제목을 숨기고 예상 출발만 표시한다", async () => {
        const item: ScheduleItem = {
            id: "7", title: "다음 주 약속", startAt: "2026-12-14T05:00:00Z", endAt: "2026-12-14T05:00:00Z",
            category: { id: "test", title: "검증", color: "#2463DB" }, travelMode: "CAR", notificationEnabled: true,
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 10, departureProvider: "TMAP" },
            travelMinutes: 40, departAt: "2026-12-14T04:10:17Z",
        };
        const estimate = getScheduleAlarmEstimate(item);
        expect(estimate.departureAt).toBe("2026-12-14T04:10:17.000Z");
        await renderCard("ALARM", "flat", { startAt: new Date(item.startAt), savedAlarmEstimate: estimate });
        expect(renderer!.root.findByProps({ children: "예상 출발" })).toBeTruthy();
        expect(JSON.stringify(renderer!.toJSON())).not.toMatch(/거리로 (예상|예측)|교통 조회 후|등록 직후/);
        expect(renderer!.root.findByProps({ children: "오후 1:10" })).toBeTruthy();
    });

    test.each([
        ["expired", 2, "오전 1:12", undefined],
        ["fresh", 2, "오전 1:12", 38],
        ["fresh", 3, "오전 1:22", 28],
    ] as const)("자차 상세와 편집이 같은 %s 상태와 일정 %i의 추천 시각을 사용한다", async (kind, scheduleId, clock, minutes) => {
        const item: ScheduleItem = {
            id: "2", title: "동작역 → 신림역", startAt: "2026-12-04T17:00:00Z", endAt: "2026-12-04T17:00:00Z",
            category: { id: "test", title: "검증", color: "#2463DB" }, travelMode: "CAR", notificationEnabled: true,
            route: { departureAlarmOnly: true, arrivalLeadMinutes: 10 }, travelMinutes: 28, departAt: "2026-12-04T16:22:00Z",
        };
        const stale = kind === "expired";
        const status: ScheduleDepartureStatus = {
            scheduleId, recommendedDepartureAt: "2026-12-04T16:12:00Z", savedRouteEstimatedDepartureAt: item.departAt,
            evaluatedAt: "2026-12-04T16:07:00Z", etaRefreshDueAt: "2026-12-04T16:08:00Z", stale,
            travelMinutes: stale ? 28 : 38, source: stale ? "SAVED_FALLBACK" : "LIVE_PROVIDER",
            failureReason: stale ? "ETA_SNAPSHOT_EXPIRED" : null, safetyBufferMinutes: 10, timeZone: "Asia/Seoul",
            liveFetchedAt: null, nextCheckAt: null, confidence: null, lastTrafficChangeMinutes: null,
            lastChangedAt: null, preparationMinutes: null, preparationStartAt: null,
        };
        const estimate = getScheduleAlarmEstimate(item, status);
        await renderCard("ALARM", "flat", { startAt: new Date(item.startAt), savedAlarmEstimate: estimate });
        const root = renderer!.root;
        expect(root.findByProps({ children: clock })).toBeTruthy();
        if (minutes) {
            expect(estimate.travelMinutes).toBe(minutes);
            expect(root.findByProps({ accessibilityLabel: "도착 예정 오전 1:50" })).toBeTruthy();
        } else {
            expect(root.findAllByProps({ children: "28분 소요" })).toHaveLength(0);
            expect(root.findAllByProps({ accessibilityLabel: "도착 예정 오전 1:50" })).toHaveLength(0);
        }
    });

    test.each([["09:30", true], ["10:00", false]] as const)("편집 시각 %s에는 같은 약속의 저장된 알림만 표시한다", async (time, sameAppointment) => {
        const scheduleStartAt = "2026-12-05T09:30:00+09:00";
        await renderCard("STANDARD", "flat", {
            startAt: new Date(`2026-12-05T${time}:00+09:00`),
            savedAlarmEstimate: { scheduleStartAt, departureAt: "2026-12-05T08:40:00+09:00", travelMinutes: 36 },
        });
        const root = renderer!.root;
        if (sameAppointment) {
            expect(root.findByProps({ children: "오전 8:40" })).toBeTruthy();
            expect(root.findByProps({ accessibilityLabel: "도착 예정 오전 9:16" })).toBeTruthy();
        } else {
            expect(root.findAllByProps({ testID: "schedule-travel-times" })).toHaveLength(0);
        }
    });

    test("이동 요약은 알림 방식과 분리하고 같은 시각과 소요 시간을 반복하지 않는다", async () => {
        await renderCard("ALARM", "flat");

        expect(
            StyleSheet.flatten(renderer!.root.findByProps({ testID: "notification-settings-flat" }).props.style),
        ).toMatchObject({
            borderWidth: 0,
            borderRadius: 0,
            padding: 0,
            backgroundColor: "transparent",
        });
        expect(
            StyleSheet.flatten(renderer!.root.findByProps({ testID: "notification-settings-toggle-row" }).props.style),
        ).toMatchObject({
            minHeight: 52,
            borderTopWidth: StyleSheet.hairlineWidth,
        });
        expect(renderer!.root.findByProps({ testID: "notification-mode-card" })).toBeTruthy();
        expect(renderer!.root.findByProps({ children: "출발 알림" })).toBeTruthy();
        expect(renderer!.root.findByProps({ children: "푸시 알림" })).toBeTruthy();
        expect(renderer!.root.findByProps({ children: "출발 알람" })).toBeTruthy();
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "notification-mode-card" }).props.style,
        )).toMatchObject({
            borderWidth: StyleSheet.hairlineWidth,
            borderRadius: 16,
            backgroundColor: "#F7F7F8",
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "schedule-travel-times" }).props.style,
        )).toMatchObject({ paddingVertical: 12 });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "notification-alert-mode-picker" }).props.style,
        )).toMatchObject({
            minHeight: 48,
            margin: 8,
            borderRadius: 10,
        });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.style,
        )).toMatchObject({
            transform: [{ scaleX: 0.88 }, { scaleY: 0.88 }],
        });
        expect(renderer!.root.findByProps({ accessibilityLabel: "출발 알림 사용" }).props.trackColor)
            .toEqual({ false: "#D1D1D6", true: "#2979FF" });
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ children: "예상 출발" }).props.style,
        )).toMatchObject({ fontWeight: "500" });
        expect(StyleSheet.flatten(
            renderer!.root
                .findByProps({ testID: "notification-alert-mode-standard" })
                .findByProps({ children: "푸시 알림" }).props.style,
        )).toMatchObject({
            color: "rgba(0,0,0,0.62)",
            fontWeight: "700",
        });
        const soundRow = renderer!.root.findByProps({ testID: "notification-alarm-sound-row" });
        expect(StyleSheet.flatten(soundRow.props.style({ pressed: false }))).toMatchObject({
            minHeight: 56,
            borderWidth: StyleSheet.hairlineWidth,
            backgroundColor: "#F7F7F8",
        });
        expect(soundRow.findByProps({ name: "musical-notes-outline" }).props.size).toBe(18);
        expect(soundRow.findByProps({ name: "chevron-forward-outline" }).props.size).toBe(16);
        expect(StyleSheet.flatten(
            soundRow.findByProps({ children: "소리 및 진동" }).props.style,
        )).toMatchObject({
            fontSize: 14,
            lineHeight: 19,
            fontWeight: "700",
        });
        const rendered = JSON.stringify(renderer!.toJSON());
        expect(rendered).not.toContain("교통 상황 반영");
        expect(rendered).toContain("예상 출발");
        expect(rendered).not.toContain("36분 소요");
        expect(rendered).not.toContain("도착 예정");
        expect(rendered).toContain("소리 및 진동");
        expect(rendered).not.toContain("권장값 적용");
        expect(rendered).toContain("차임");
        expect(rendered).not.toContain("NoLate가 직접 만든 알람 화면");
        expect(rendered).not.toContain("지원 기기");
        expect(rendered).not.toContain("AlarmKit");
        expect(rendered).not.toContain("NoLate 벨소리 알람 권한");
        expect(rendered).not.toContain("설정 필요");
    });

    const press = async (label: string) => {
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: label }).props.onPress();
        });
    };

    test("저장된 기본음을 읽기 전에는 기본값을 현재 선택으로 표시하지 않는다", async () => {
        const nativeRead = deferred<"BELL">();
        mockGetNativeAlarmSound.mockReturnValueOnce(nativeRead.promise);
        await renderCard("ALARM", "flat");

        const pending = renderer!.root.findByProps({ accessibilityLabel: "소리 및 진동, 기본 알람음 확인 중" });
        expect(pending.props.accessibilityState).toEqual({ disabled: true, busy: true });
        await act(async () => { pending.props.onPress(); });
        expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
        expect(mockSetNativeAlarmSound).not.toHaveBeenCalled();

        await act(async () => { nativeRead.resolve("BELL"); });
        await press("소리 및 진동, 현재 벨");
        expect(renderer!.root.findByProps({ accessibilityLabel: "벨 알람음" }).props.accessibilityState.checked).toBe(true);
        await press("차임 알람음");
        await press("알람음 적용");
        expect(mockSetNativeAlarmSound).toHaveBeenCalledWith("CHIME");
    });

    test("선택, 미리 듣기, 적용을 각각 조작한다", async () => {
        await renderCard("ALARM", "flat");
        await press("소리 및 진동, 현재 차임");

        const soundList = renderer!.root.findByProps({ accessibilityLabel: "알람음 목록" });
        const labels = ["차임", "벨", "비프", "디지털", "크리스털", "노크", "3연속", "상승 신호", "사이렌", "경적"];
        expect(new Set(soundList.findAllByProps({ accessibilityRole: "radio" })
            .map(option => option.props.accessibilityLabel))).toEqual(new Set(labels.map(label => `${label} 알람음`)));
        expect(renderer!.root.findByProps({ children: "모든 출발 알람에 적용돼요." })).toBeTruthy();
        expect(StyleSheet.flatten(renderer!.root.findByProps({ testID: "alarm-sound-picker-sheet" }).props.style))
            .toMatchObject({ backgroundColor: "#FFFFFF" });
        const apply = renderer!.root.findByProps({ accessibilityLabel: "알람음 적용" });
        expect(StyleSheet.flatten(apply.props.style({ pressed: false }))).toMatchObject({ backgroundColor: actions.primary });

        await press("경적 알람음");
        expect(mockStartAlarmAudio).not.toHaveBeenCalled();
        await press("벨 미리 듣기");
        expect(mockStartAlarmAudio).toHaveBeenCalledWith("BELL", expect.any(Function));
        expect(renderer!.root.findByProps({ testID: "alarm-sound-playing-indicator" })).toBeTruthy();
        expect(renderer!.root.findByProps({ accessibilityLabel: "벨 미리 듣기 중지" }).props.accessibilityState.selected).toBe(true);
        expect(renderer!.root.findByProps({ accessibilityLabel: "경적 알람음" }).props.accessibilityState.checked).toBe(true);
        await act(async () => { mockStartAlarmAudio.mock.lastCall![1](false); });
        expect(renderer!.root.findAllByProps({ testID: "alarm-sound-playing-indicator" })).toHaveLength(0);
        expect(mockStopAlarmAudio).toHaveBeenCalledTimes(1);
        expect(mockSetNativeAlarmSound).not.toHaveBeenCalled();
        expect(mockSetLocalAlarmSound).not.toHaveBeenCalled();

        await press("알람음 적용");
        expect(mockSetNativeAlarmSound).toHaveBeenCalledWith("KLAXON");
        expect(mockSetLocalAlarmSound).toHaveBeenCalledWith("KLAXON");
        expect(mockStartAlarmAudio).toHaveBeenCalledTimes(1);
        expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
        expect(renderer!.root.findByProps({ accessibilityLabel: "소리 및 진동, 현재 경적" })).toBeTruthy();
    });

    test("중지된 재생 요청이 늦게 끝나도 다음 미리 듣기의 로딩을 해제하지 않는다", async () => {
        const previousPreview = deferred<{ stop: jest.Mock; setMuted: jest.Mock }>();
        const nextPreview = deferred<{ stop: jest.Mock; setMuted: jest.Mock }>();
        const stopPrevious = jest.fn().mockResolvedValue(undefined);
        const stopNext = jest.fn().mockResolvedValue(undefined);
        mockStartAlarmAudio.mockReturnValueOnce(previousPreview.promise).mockReturnValueOnce(nextPreview.promise);
        await renderCard("ALARM", "flat");
        await press("소리 및 진동, 현재 차임");
        await press("벨 미리 듣기");
        await act(async () => { appStateHandler?.("background"); });
        await act(async () => { appStateHandler?.("active"); });
        await press("비프 미리 듣기");
        await act(async () => { previousPreview.resolve({ stop: stopPrevious, setMuted: jest.fn() }); });
        expect(stopPrevious).toHaveBeenCalledTimes(1);
        expect(renderer!.root.findByProps({ accessibilityLabel: "비프 미리 듣기" }).props.disabled).toBe(true);
        await act(async () => { nextPreview.resolve({ stop: stopNext, setMuted: jest.fn() }); });
        expect(renderer!.root.findByProps({ accessibilityLabel: "비프 미리 듣기 중지" }).props.disabled).toBe(false);
        await press("알람음 선택 닫기");
        expect(stopNext).toHaveBeenCalledTimes(1);
    });

    test("적용하지 않고 닫으면 미리 듣기를 중지하고 선택을 버린다", async () => {
        await renderCard("ALARM", "flat");
        await press("소리 및 진동, 현재 차임");
        await press("벨 알람음");
        await press("벨 미리 듣기");
        await press("알람음 선택 닫기");

        expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
        expect(mockStopAlarmAudio).toHaveBeenCalledTimes(1);
        expect(mockSetNativeAlarmSound).not.toHaveBeenCalled();
        await press("소리 및 진동, 현재 차임");
        expect(renderer!.root.findByProps({ accessibilityLabel: "차임 알람음" }).props.accessibilityState.checked).toBe(true);
    });

    test("빠른 일정에서 적용한 기본음을 이미 열린 일정 폼에서도 표시한다", async () => {
        const previousRead = deferred<"CHIME">();
        mockGetNativeAlarmSound.mockReturnValueOnce(previousRead.promise);
        await act(async () => {
            renderer = TestRenderer.create(
                <>
                    <AlarmSoundSettings available flat={false} />
                    <AlarmSoundSettings available flat />
                </>,
            );
        });
        const quick = renderer!.root.findAllByType(AlarmSoundSettings)[1];
        await act(async () => {
            quick.findByProps({ accessibilityLabel: "소리 및 진동, 현재 차임" }).props.onPress();
        });
        await act(async () => {
            quick.findByProps({ accessibilityLabel: "벨 알람음" }).props.onPress();
        });
        await act(async () => {
            quick.findByProps({ accessibilityLabel: "알람음 적용" }).props.onPress();
        });
        await act(async () => { previousRead.resolve("CHIME"); });

        expect(mockSetNativeAlarmSound).toHaveBeenCalledTimes(1);
        expect(quick.findByType(Modal).props.visible).toBe(false);
        expect(renderer!.root.findByProps({ accessibilityLabel: "소리 및 진동, 현재 벨, 모든 출발 알람에 적용" })).toBeTruthy();
        expect(quick.findByProps({ accessibilityLabel: "소리 및 진동, 현재 벨" })).toBeTruthy();
    });

    test("백그라운드에서 적용이 끝나도 미리 듣기를 시작하지 않는다", async () => {
        const nativeSave = deferred<boolean>();
        mockSetNativeAlarmSound.mockReturnValueOnce(nativeSave.promise);
        await renderCard("ALARM", "flat");
        await press("소리 및 진동, 현재 차임");
        await press("비프 알람음");
        await press("알람음 적용");

        expect(renderer!.root.findByProps({ accessibilityLabel: "알람음 적용" }).props.accessibilityState.busy).toBe(true);
        await act(async () => { appStateHandler?.("background"); });
        await act(async () => { nativeSave.resolve(true); });

        expect(mockSetLocalAlarmSound).toHaveBeenCalledWith("BEEP");
        expect(mockStartAlarmAudio).not.toHaveBeenCalled();
    });

    test("네이티브 저장에 실패하면 새 선택을 유지하며 다시 적용할 수 있다", async () => {
        mockSetNativeAlarmSound.mockResolvedValueOnce(false);
        await renderCard("ALARM", "flat");
        await press("소리 및 진동, 현재 차임");
        await press("벨 알람음");
        await press("알람음 적용");

        expect(mockSetLocalAlarmSound).not.toHaveBeenCalled();
        expect(mockStartAlarmAudio).not.toHaveBeenCalled();
        expect(renderer!.root.findByType(Modal).props.visible).toBe(true);
        expect(renderer!.root.findByProps({ accessibilityLabel: "벨 알람음" }).props.accessibilityState.checked).toBe(true);
        expect(renderer!.root.findByProps({ children: "알람음을 바꾸지 못했어요. 다시 시도해 주세요." })).toBeTruthy();

        await press("알람음 적용");
        expect(mockSetLocalAlarmSound).toHaveBeenCalledWith("BELL");
        expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
    });

    test("네이티브 저장 후 로컬 캐시에 실패해도 적용한 음을 유지한다", async () => {
        mockSetLocalAlarmSound.mockRejectedValueOnce(new Error("storage unavailable"));
        await renderCard("ALARM", "flat");
        await press("소리 및 진동, 현재 차임");
        await press("비프 알람음");
        await press("알람음 적용");

        expect(mockSetNativeAlarmSound).toHaveBeenCalledWith("BEEP");
        expect(mockStartAlarmAudio).not.toHaveBeenCalled();
        expect(renderer!.root.findByProps({ accessibilityLabel: "소리 및 진동, 현재 비프" })).toBeTruthy();
    });

    test("최초 iOS 알림 요청은 앱 안의 알림 허용 버튼으로 시작한다", async () => {
        mockGetCapabilities.mockResolvedValue({
            ...iosReady,
            notificationAuthorized: false,
            notificationAuthorization: "notDetermined",
            reason: "NOTIFICATION_PERMISSION_NOT_DETERMINED",
        });
        await renderCard("ALARM", "flat");

        expect(renderer!.root.findByProps({ children: "알림 권한이 필요해요" })).toBeTruthy();
        expect(
            renderer!.root.findByProps({
                accessibilityLabel: "소리 및 진동, 현재 차임",
            }).props.disabled,
        ).toBe(false);

        await act(async () => {
            await renderer!.root
                .findByProps({
                    accessibilityLabel: "알림 권한이 필요해요, 알림 허용",
                })
                .props.onPress();
        });

        expect(mockRequestPushNotificationPermission).toHaveBeenCalledTimes(1);
        expect(mockOpenNotificationSettings).not.toHaveBeenCalled();
        expect(linkingSpy).not.toHaveBeenCalled();
    });

    test("거부된 iOS 알림은 설정 화면 하나만 제안한다", async () => {
        mockGetCapabilities.mockResolvedValue({
            ...iosReady,
            notificationAuthorized: false,
            notificationAuthorization: "denied",
            reason: "NOTIFICATION_PERMISSION_REQUIRED",
        });
        await renderCard("ALARM", "flat");

        expect(renderer!.root.findByProps({ children: "알림이 꺼져 있어요" })).toBeTruthy();
        expect(
            renderer!.root.findByProps({
                accessibilityLabel: "알림이 꺼져 있어요, 설정 열기",
            }),
        ).toBeTruthy();

        await act(async () => {
            await renderer!.root
                .findByProps({
                    accessibilityLabel: "알림이 꺼져 있어요, 설정 열기",
                })
                .props.onPress();
        });

        expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
        expect(linkingSpy).not.toHaveBeenCalled();
        expect(mockRequestPushNotificationPermission).not.toHaveBeenCalled();
    });

    test("알림 사운드가 꺼진 경우에만 필요한 소비자 안내를 표시한다", async () => {
        mockGetCapabilities.mockResolvedValue({
            ...iosReady,
            soundAuthorization: "disabled",
            reason: "SOUND_DISABLED",
        });
        await renderCard("ALARM", "flat");

        expect(
            renderer!.root.findByProps({
                children: "알림 소리가 꺼져 있어요",
            }),
        ).toBeTruthy();
        expect(
            renderer!.root.findByProps({
                accessibilityLabel: "소리 및 진동, 현재 차임",
            }).props.disabled,
        ).toBe(false);
    });

    test("자체 알람 미지원 빌드는 설정 표 대신 NoLate 푸시 전환만 제안한다", async () => {
        mockGetCapabilities.mockResolvedValue({
            ...iosReady,
            supported: false,
            reason: "NATIVE_MODULE_UNAVAILABLE",
        });
        await renderCard("ALARM", "flat");

        expect(renderer!.root.findByProps({ children: "출발 알람을 사용할 수 없어요" })).toBeTruthy();
        expect(
            renderer!.root.findAllByProps({
                testID: "notification-alarm-sound-row",
            }),
        ).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ children: "설정 열기" })).toHaveLength(0);

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "푸시 알림으로 전환" }).props.onPress();
        });
        expect(onAlertModeChange).toHaveBeenCalledWith("STANDARD");
    });

    test("상태 재확인에서 자체 알람 미지원으로 바뀌면 열린 시트와 미리 듣기를 닫는다", async () => {
        mockGetCapabilities
            .mockResolvedValueOnce(iosReady)
            .mockResolvedValueOnce({
                ...iosReady,
                supported: false,
                reason: "NATIVE_MODULE_UNAVAILABLE",
            });
        await renderCard("ALARM", "flat");

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "소리 및 진동, 현재 차임" }).props.onPress();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "차임 미리 듣기" }).props.onPress();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
        });
        expect(mockStartAlarmAudio).toHaveBeenCalledWith("CHIME", expect.any(Function));

        await act(async () => {
            appStateHandler?.("active");
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
        expect(mockStopAlarmAudio).toHaveBeenCalledTimes(1);
        expect(renderer!.root.findAllByProps({ testID: "notification-alarm-sound-row" })).toHaveLength(0);
    });

    test("Android의 정확한 예약 설정도 권한 표 없이 한 문장으로 안내한다", async () => {
        mockGetCapabilities.mockResolvedValue({
            supported: true,
            platform: "android",
            exactAlarmAuthorized: false,
            fullScreenAuthorized: true,
            notificationAuthorized: true,
            reason: "EXACT_ALARM_PERMISSION_REQUIRED",
        });
        await renderCard("ALARM", "flat");

        expect(renderer!.root.findByProps({ children: "예약 시각 알림을 켜 주세요" })).toBeTruthy();
        expect(renderer!.root.findAllByProps({ children: "정확한 알람" })).toHaveLength(0);
        expect(renderer!.root.findAllByProps({ children: "전체 화면 표시" })).toHaveLength(0);

        await act(async () => {
            await renderer!.root
                .findByProps({
                    accessibilityLabel: "예약 시각 알림을 켜 주세요, 설정 열기",
                })
                .props.onPress();
        });
        expect(mockOpenExactAlarmSettings).toHaveBeenCalledTimes(1);
    });

    test("늦게 끝난 이전 capability 응답이 최신 상태를 덮어쓰지 않는다", async () => {
        const first = deferred<typeof iosReady>();
        mockGetCapabilities.mockReturnValueOnce(first.promise).mockResolvedValueOnce(iosReady);

        await act(async () => {
            renderer = TestRenderer.create(
                <NotificationSettingsCard
                    routeReady
                    enabled
                    alertMode="ALARM"
                    scheduleId="42"
                    leadMinutes={60}
                    intervalMinutes={20}
                    policy={policy}
                    onEnabledChange={jest.fn()}
                    onAlertModeChange={onAlertModeChange}
                    onLeadMinutesChange={jest.fn()}
                    onIntervalMinutesChange={jest.fn()}
                />,
            );
            await Promise.resolve();
        });

        await act(async () => {
            appStateHandler?.("active");
            await Promise.resolve();
            await Promise.resolve();
        });
        expect(
            renderer!.root.findAllByProps({
                testID: "notification-permission-notice",
            }),
        ).toHaveLength(0);

        await act(async () => {
            first.resolve({
                ...iosReady,
                notificationAuthorized: false,
                notificationAuthorization: "denied",
            });
            await Promise.resolve();
        });
        expect(
            renderer!.root.findAllByProps({
                testID: "notification-permission-notice",
            }),
        ).toHaveLength(0);
    });

    test("알람음 재생 실패를 live region으로 안내한다", async () => {
        mockStartAlarmAudio.mockRejectedValue(new Error("audio unavailable"));
        await renderCard("ALARM", "flat");

        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "소리 및 진동, 현재 차임" }).props.onPress();
            await Promise.resolve();
        });
        await act(async () => {
            renderer!.root.findByProps({ accessibilityLabel: "비프 미리 듣기" }).props.onPress();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
        });

        expect(
            renderer!.root.findByProps({
                children: "소리를 재생하지 못했어요.",
            }).props.accessibilityLiveRegion,
        ).toBe("polite");
    });
});
