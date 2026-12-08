import React from "react";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ScheduleTimeEditor, { type EditorTravel } from "../src/modules/schedule/components/form/ScheduleTimeEditor";
import { saveCategoryArrivalLead } from "../src/modules/schedule/arrivalLeadPreference";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";

jest.mock("../src/modules/auth/authStorage", () => ({ getAuthMember: async () => ({ id: 8 }) }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));

const appointment = new Date(2027, 2, 3, 9);
let renderer: ReactTestRenderer;
const button = (accessibilityLabel: string) => renderer.root.findByProps({ accessibilityLabel });
const press = async (label: string) => act(async () => { button(label).props.onPress(); });

async function render(travel: EditorTravel, arrivalLead = 10) {
    await act(async () => {
        renderer = TestRenderer.create(
            <ThemeProvider>
                <ScheduleTimeEditor appointment={appointment} categoryId="category" arrivalLead={arrivalLead}
                    travel={travel} onPick={jest.fn()} />
            </ThemeProvider>
        );
    });
}

beforeEach(async () => { await AsyncStorage.clear(); });
afterEach(async () => { await act(async () => renderer?.unmount()); });

test("같은 숫자라도 직접 정한 여유는 복원할 때까지 이 일정에만 적용한다", async () => {
    await saveCategoryArrivalLead(8, "category", 10);
    const reset = jest.fn();
    await render({
        travelMinutes: 40, arrivalLeadOverridden: true, onArrivalLeadChange: jest.fn(), onArrivalLeadReset: reset,
    });
    expect(button("일정 시간 편집").props.accessibilityValue.text).toContain("오전 8:10 출발");
    await press("일정 시간 편집");
    expect(button("도착 여유").props.accessibilityValue.text).toBe("이 일정만 10분");
    await press("도착 여유");
    await act(async () => { await saveCategoryArrivalLead(8, "category", 0); });
    expect(button("기본값으로 복원").props.accessibilityValue.text).toBe("없음");
    await press("기본값으로 복원");
    expect(reset).toHaveBeenCalledTimes(1);
    expect(button("도착 여유").props.accessibilityState.expanded).toBe(false);
});

test("시작이 바뀐 이전 이동 예상값은 출발 시각으로 표시하지 않는다", async () => {
    await render({
        travelMinutes: 40, onArrivalLeadChange: jest.fn(),
        savedAlarmEstimate: {
            scheduleStartAt: new Date(2027, 2, 3, 8).toISOString(),
            departureAt: new Date(2027, 2, 3, 7, 10).toISOString(),
            travelMinutes: 40,
        },
    });
    expect(button("일정 시간 편집").props.accessibilityValue.text).not.toContain("출발");
    await press("일정 시간 편집");
    expect(renderer.root.findAllByProps({ children: "예상 출발" })).toHaveLength(0);
    expect(button("도착 여유").props.accessibilityValue.text).toBe("앱 기본값 10분");
    expect(button("시작 시간 오전 9:00")).toBeTruthy();
});

test("0분과 전날 출발을 함께 표시하고 접었다가 열면 조절기는 접혀 있다", async () => {
    await saveCategoryArrivalLead(8, "category", 0);
    await render({ travelMinutes: 555, onArrivalLeadChange: jest.fn() }, 0);
    expect(button("일정 시간 편집").props.accessibilityValue.text).toContain("전날 오후 11:45 출발");
    await press("일정 시간 편집");
    expect(button("도착 여유").props.accessibilityValue.text).toBe("카테고리 기본값 없음");
    await press("도착 여유");
    expect(button("5분 줄이기").props.disabled).toBe(true);
    await press("일정 시간 접기");
    await press("일정 시간 편집");
    expect(button("도착 여유").props.accessibilityState.expanded).toBe(false);
    expect(button("예상 출발 전날 오후 11:45").props.onPress).toBeUndefined();
});
