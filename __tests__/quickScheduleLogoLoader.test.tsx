import React from "react";
import { Animated, Image, StyleSheet } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import BrandedLoader, { BrandedLoadingState, type BrandedLoaderSize } from "../src/ui/BrandedLoader";
import LoadingIndicator from "../src/ui/LoadingIndicator";
import { useSystemReduceMotion } from "../src/modules/performance/useSystemReduceMotion";
import { QuickScheduleLoadingStep } from "../src/modules/schedule/components/form/QuickScheduleStatusSteps";

jest.mock("../src/modules/performance/useSystemReduceMotion", () => ({ useSystemReduceMotion: jest.fn(() => false) }));
jest.mock("../src/modules/theme/ThemeContext", () => ({ useTheme: () => ({ colors: {}, mode: "light" }) }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));

const artwork = require("../assets/nolate-loading-mark.png");
let renderer: ReactTestRenderer;
let stop: jest.Mock;
let stopTurn: jest.Mock;

beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    jest.mocked(useSystemReduceMotion).mockReturnValue(false);
    stop = jest.fn();
    stopTurn = jest.fn();
    jest.spyOn(Animated, "loop").mockReturnValue({ start: jest.fn(), stop: stopTurn, reset: jest.fn() });
    jest.spyOn(Animated, "timing").mockReturnValue({ start: jest.fn(), stop, reset: jest.fn() });
});
afterEach(() => {
    if (renderer) act(() => renderer.unmount());
    jest.restoreAllMocks();
});

test.each<[BrandedLoaderSize, number]>([["full", 82], ["section", 34], ["inline", 20]])(
    "%s uses the same uncropped NoLate mark", (size, width) => {
        act(() => { renderer = TestRenderer.create(<BrandedLoader accessibilityLabel="경로를 찾는 중" size={size} />); });
        const image = renderer.root.findByType(Image);
        expect(image.props.source).toBe(artwork);
        expect(image.props.resizeMode).toBe("contain");
        expect(StyleSheet.flatten(image.props.style)).toEqual({ width, height: width });
        expect(renderer.root.findByProps({ testID: 'branded-loader-' + size }).props.accessibilityLabel).toBe("경로를 찾는 중");
    },
);

test.each([true, false])("analysis and saving use the same mark (%s)", (isAnalyzing) => {
    act(() => { renderer = TestRenderer.create(<QuickScheduleLoadingStep colors={{ textPrimary: "#111", textSecondary: "#555" }}
        label="처리 중" isAnalyzing={isAnalyzing} />); });
    expect(renderer.root.findByType(Image).props.source).toBe(artwork);
    expect(StyleSheet.flatten(renderer.root.findByType(Image).props.style).width).toBeGreaterThanOrEqual(isAnalyzing ? 96 : 82);
    const effectId = isAnalyzing ? "nolate-loading-scan" : "nolate-loading-stack";
    expect(renderer.root.findAllByProps({ testID: effectId }).some(node => typeof node.type === "string")).toBe(true);
    expect(Animated.timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ duration: isAnalyzing ? 1420 : 1320 }));
});

test.each<["inline" | "compact" | "regular", number]>([["inline", 20], ["compact", 20], ["regular", 28]])(
    "%s status uses the blue mark even on an inverse surface", (size, width) => {
        act(() => { renderer = TestRenderer.create(<LoadingIndicator size={size} tone="inverse" delayMs={150} />); });
        const image = renderer.root.findByType(Image);
        expect(image.props.source).toBe(artwork);
        expect(StyleSheet.flatten(image.props.style)).toEqual({ width, height: width });
    },
);

test("the full loading card lifts above its shadow with a reflection clipped to the logo", () => {
    act(() => {
        renderer = TestRenderer.create(<BrandedLoader startup size="full" accessibilityLabel="NoLate 준비 중" />);
    });

    const card = renderer.root.findByProps({ testID: "nolate-loading-card" });
    expect(StyleSheet.flatten(card.props.style).transform.map((step: object) => Object.keys(step)[0]))
        .toEqual(["perspective", "translateY", "rotateY", "rotate", "scale"]);
    expect(renderer.root.findByProps({ testID: "nolate-loading-shadow" })).toBeDefined();
    const reflection = card.findByProps({ testID: "nolate-loading-reflection" });
    expect(StyleSheet.flatten(reflection.props.style).overflow).toBe("hidden");

    jest.mocked(useSystemReduceMotion).mockReturnValue(true);
    act(() => renderer.update(<BrandedLoader startup size="full" accessibilityLabel="NoLate 준비 중" />));

    expect(renderer.root.findAllByProps({ testID: "nolate-loading-shadow" })).toHaveLength(0);
    expect(renderer.root.findAllByProps({ testID: "nolate-loading-reflection" })).toHaveLength(0);
    expect(renderer.root.findAllByProps({ testID: "nolate-loading-ripple" })).toHaveLength(0);
    expect(renderer.root.findByType(Image).props.source).toBe(artwork);
});

test("route and calendar loading pick different motion without parsing the label", () => {
    act(() => {
        renderer = TestRenderer.create(<BrandedLoadingState size="full" variant="route" accessibilityLabel="조회 중" />);
    });
    expect(Animated.timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ duration: 1550 }));
    expect(renderer.root.findByProps({ testID: "nolate-loading-trail" })).toBeDefined();
    expect(renderer.root.findAllByProps({ testID: "nolate-loading-ripple" })).toHaveLength(0);

    act(() => renderer.update(<BrandedLoadingState size="full" variant="calendar" accessibilityLabel="조회 중" />));
    expect(Animated.timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ duration: 1860 }));
    expect(renderer.root.findByProps({ testID: "nolate-loading-ripple" })).toBeDefined();
    expect(renderer.root.findAllByProps({ testID: "nolate-loading-trail" })).toHaveLength(0);
});

test("startup and the native launch screen use identical artwork", () => {
    act(() => { renderer = TestRenderer.create(<BrandedLoadingState startup size="full" accessibilityLabel="준비 중" />); });
    expect(renderer.root.findByType(Image).props.source).toBe(artwork);
    const asset = (name: string) => readFileSync(resolve(__dirname, "..", name));
    expect(asset("assets/nolate-loading-mark.png").equals(asset("ios/NoLateFE/Images.xcassets/SplashScreenLogo.imageset/nolate-logo@3x.png"))).toBe(true);
    expect(Animated.timing).toHaveBeenCalledTimes(1);
    expect(Animated.loop).toHaveBeenCalledTimes(1);
    expect(renderer.root.findByProps({ testID: "branded-loading-state-content" }).props.accessibilityElementsHidden).toBe(true);
});

test("the iOS startup handoff can show the same mark without restarting motion", () => {
    act(() => {
        renderer = TestRenderer.create(<BrandedLoadingState startup animateMark={false} accessibilityLabel="준비 중" />);
    });
    expect(renderer.root.findByType(Image).props.source).toBe(artwork);
    expect(renderer.root.findAllByProps({ testID: "nolate-loading-reflection" })).toHaveLength(0);
    expect(Animated.loop).not.toHaveBeenCalled();
});

test("enabling reduced motion stops the fade and keeps the mark visible", () => {
    const view = () => <BrandedLoader accessibilityLabel="지도 준비 중" size="inline" />;
    act(() => { renderer = TestRenderer.create(view()); });
    expect(Animated.timing).toHaveBeenCalledTimes(2);
    jest.mocked(useSystemReduceMotion).mockReturnValue(true);
    act(() => renderer.update(view()));
    expect(stop).toHaveBeenCalled();
    expect(stopTurn).toHaveBeenCalled();
    const card = renderer.root.findByProps({ testID: "nolate-loading-card" });
    expect(StyleSheet.flatten(card.props.style)).toBeFalsy();
    jest.mocked(useSystemReduceMotion).mockReturnValue(false);
    act(() => renderer.update(view()));
    expect(Animated.timing).toHaveBeenCalledTimes(3);
});
