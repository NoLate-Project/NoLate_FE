import React from "react";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { useSharedValue } from "react-native-reanimated";
import { useAgendaSheetMotion } from "../src/modules/schedule/components/list/useAgendaSheetMotion";

const reanimated = jest.requireMock("react-native-reanimated") as {
    __setTimingCallbacksDeferred: (deferred: boolean) => void;
    __flushTimingCallbacks: (finished?: boolean) => void;
    __resetTimingCallbacks: () => void;
};

let renderer: ReactTestRenderer | undefined;

function setup(reduceMotion = false) {
    let motion: ReturnType<typeof useAgendaSheetMotion>;
    function Probe() {
        const restingTop = useSharedValue(500);
        const expandedTop = useSharedValue(220);
        motion = useAgendaSheetMotion({ restingTop, expandedTop, reduceMotion });
        return null;
    }
    act(() => { renderer = TestRenderer.create(<Probe />); });
    const result = { get current() { return motion; } };
    const pan = (result.current.pan as unknown as { __mockCallbacks: {
        onStart: () => void;
        onUpdate: (event: { translationY: number }) => void;
        onEnd: (event: { translationY: number; velocityY: number }, success: boolean) => void;
        onFinalize: (event: object, success: boolean) => void;
    } }).__mockCallbacks;
    return { result, pan };
}

afterEach(() => {
    act(() => renderer?.unmount());
    reanimated.__resetTimingCallbacks();
});

test("holds the expanded scroll viewport through the drag and commits the detent after settling", () => {
    reanimated.__setTimingCallbacksDeferred(true);
    const { result, pan } = setup();

    act(() => {
        pan.onStart();
        pan.onUpdate({ translationY: -70 });
    });
    expect(result.current.progress.value).toBe(0.25);
    expect(result.current.viewportExpanded.value).toBe(true);
    expect(result.current.expanded).toBe(false);

    act(() => pan.onEnd({ translationY: -70, velocityY: 0 }, true));
    expect(result.current.expanded).toBe(false);
    act(() => reanimated.__flushTimingCallbacks());
    expect(result.current.expanded).toBe(true);

    act(() => {
        pan.onStart();
        pan.onUpdate({ translationY: 140 });
        pan.onEnd({ translationY: 140, velocityY: 0 }, true);
    });
    expect(result.current.viewportExpanded.value).toBe(true);
    act(() => reanimated.__flushTimingCallbacks());
    expect(result.current.viewportExpanded.value).toBe(false);
    expect(result.current.expanded).toBe(false);
});

test("a canceled drag returns to its last requested detent", () => {
    const { result, pan } = setup();
    act(() => {
        pan.onStart();
        pan.onUpdate({ translationY: -280 });
    });
    expect(result.current.progress.value).toBe(1);
    act(() => pan.onFinalize({}, false));
    expect(result.current.progress.value).toBe(0);
    expect(result.current.viewportExpanded.value).toBe(false);
});

test("a second tap reverses a pending expansion before React commits it", () => {
    reanimated.__setTimingCallbacksDeferred(true);
    const { result } = setup();
    act(() => result.current.toggle());
    expect(result.current.expanded).toBe(false);
    result.current.progress.value = 0.4;

    act(() => {
        reanimated.__flushTimingCallbacks(false);
        result.current.toggle();
    });
    expect(result.current.progress.value).toBe(0);
    act(() => reanimated.__flushTimingCallbacks());
    expect(result.current.viewportExpanded.value).toBe(false);
    expect(result.current.expanded).toBe(false);
});

test("Reduce Motion remains at the current detent until the gesture ends", () => {
    const { result, pan } = setup(true);
    act(() => {
        pan.onStart();
        pan.onUpdate({ translationY: -70 });
    });
    expect(result.current.progress.value).toBe(0);
    act(() => pan.onEnd({ translationY: -70, velocityY: 0 }, true));
    expect(result.current.progress.value).toBe(1);
    expect(result.current.expanded).toBe(true);
});
