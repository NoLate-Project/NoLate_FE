import React from "react";
import { ActionSheetIOS, StyleSheet } from "react-native";
import TestRenderer, { act, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

import LocationInputRow from "../src/modules/schedule/components/form/LocationInputRow";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));

describe("LocationInputRow accessibility", () => {
    let renderer: ReactTestRenderer | undefined;

    beforeAll(() => {
        (
            globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
        ).IS_REACT_ACT_ENVIRONMENT = true;
    });

    afterEach(async () => {
        await act(async () => renderer?.unmount());
        renderer = undefined;
    });

    test("경로 수정과 지우기를 중첩되지 않은 독립 버튼으로 제공한다", async () => {
        const onPress = jest.fn();
        const onClear = jest.fn();
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <LocationInputRow
                        originValue="집"
                        destinationValue="서울역"
                        travelMode="TRANSIT"
                        travelMinutes={30}
                        onPress={onPress}
                        onClear={onClear}
                    />
                </ThemeProvider>
            );
        });

        const editButton = renderer!.root.findByProps({
            accessibilityLabel: "이동 경로 수정, 집 → 서울역",
        });
        const clearButton = renderer!.root.findByProps({
            accessibilityLabel: "설정한 이동 경로 지우기",
        });
        expect(renderer!.root.findByProps({ children: "대중교통 · 약 30분" })).toBeTruthy();
        let ancestor: ReactTestInstance | null = clearButton.parent;
        while (ancestor) {
            expect(ancestor).not.toBe(editButton);
            ancestor = ancestor.parent;
        }

        await act(async () => {
            editButton.props.onPress();
            clearButton.props.onPress();
        });
        expect(onPress).toHaveBeenCalledTimes(1);
        expect(onClear).toHaveBeenCalledTimes(1);
        expect(editButton.findByProps({ name: "chevron-forward-outline" }).props.accessible).toBe(false);
        expect(clearButton.findByProps({ name: "close-outline" }).props.size).toBe(18);
        expect(StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "location-input-clear-surface" }).props.style,
        )).toMatchObject({
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: "transparent",
        });
        expect(StyleSheet.flatten(clearButton.props.style)).toMatchObject({ width: 44, height: 44 });
    });

    test("수정 화면에서는 경로를 바로 열고 더보기 메뉴에서만 지운다", async () => {
        const onPress = jest.fn();
        const onClear = jest.fn();
        const sheet = jest.spyOn(ActionSheetIOS, "showActionSheetWithOptions").mockImplementation(() => undefined);
        try {
            await act(async () => {
                renderer = TestRenderer.create(
                    <ThemeProvider>
                        <LocationInputRow variant="edit" originValue="집" destinationValue="서울역"
                            onPress={onPress} onClear={onClear} />
                    </ThemeProvider>,
                );
            });
            const route = renderer!.root.findByProps({ accessibilityLabel: "이동 경로 수정, 집 → 서울역" });
            const more = renderer!.root.findByProps({ accessibilityLabel: "이동 경로 더보기" });
            await act(async () => { route.props.onPress(); more.props.onPress(); });
            expect(onPress).toHaveBeenCalledTimes(1);
            expect(onClear).not.toHaveBeenCalled();
            const [options, select] = sheet.mock.calls[0];
            expect(options).toMatchObject({ options: ["경로 수정", "경로 지우기", "취소"], destructiveButtonIndex: 1, cancelButtonIndex: 2 });
            select(2);
            expect(onClear).not.toHaveBeenCalled();
            select(1);
            expect(onClear).toHaveBeenCalledTimes(1);
        } finally {
            sheet.mockRestore();
        }
    });

    test("빈 경로는 짧은 문구로 다음 행동과 결과를 안내한다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <LocationInputRow
                        originValue=""
                        destinationValue=""
                        onPress={jest.fn()}
                    />
                </ThemeProvider>,
            );
        });

        const addRoute = renderer!.root.findByProps({ accessibilityLabel: "출발지와 도착지 추가" });
        expect(addRoute.findByProps({ name: "navigate-outline" }).props.accessible).toBe(false);
        expect(renderer!.root.findByProps({ children: "출발지·도착지 추가" })).toBeTruthy();
        expect(renderer!.root.findByProps({ children: "이동수단 선택" })).toBeTruthy();
    });

    test("공유 폼에서도 60pt 터치 영역과 가벼운 그룹 표면을 사용한다", async () => {
        await act(async () => {
            renderer = TestRenderer.create(
                <ThemeProvider>
                    <LocationInputRow
                        originValue=""
                        destinationValue=""
                        onPress={jest.fn()}
                    />
                </ThemeProvider>,
            );
        });

        const cardStyle = StyleSheet.flatten(
            renderer!.root.findByProps({ testID: "location-input-card" }).props.style,
        );
        const routePressable = renderer!.root.findByProps({ testID: "location-input-pressable" });
        const pressableStyle = StyleSheet.flatten(routePressable.props.style({ pressed: false }));
        const pressedStyle = StyleSheet.flatten(routePressable.props.style({ pressed: true }));
        expect(renderer!.root.findAllByProps({ children: "이동 정보" })).toHaveLength(0);
        expect(cardStyle).toMatchObject({ borderWidth: 0 });
        expect(pressableStyle).toMatchObject({ minHeight: 60, paddingVertical: 10 });
        expect(pressedStyle).toMatchObject({ opacity: 0.6 });
        const chevron = renderer!.root.findByProps({ name: "chevron-forward-outline" });
        expect(chevron.props).toMatchObject({ size: 16, color: "#6e6e73", accessible: false });
    });
});
