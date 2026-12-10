import { typography } from "../../src/modules/theme/typography";
import { actions, actionFill, buttonStyles } from "../../src/modules/theme/actions";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
    AccessibilityInfo,
    Animated,
    Easing,
    Pressable,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSystemReduceMotion } from "../../src/modules/performance/useSystemReduceMotion";

import {
    getProductTourButtonLabel,
    PRODUCT_TOUR_STEPS,
    type ProductTourStep,
} from "../../src/modules/onboarding/productTour";
import { useTheme } from "../../src/modules/theme/ThemeContext";

const EXAMPLE_TITLE = "강남역에서 점심 약속";
const DEPARTURE_CLOCK_REVEAL_MS = 200;

export default function ProductTourScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { colors, mode } = useTheme();
    const reduceMotion = useSystemReduceMotion();
    const [stepIndex, setStepIndex] = useState(0);
    const [transitioning, setTransitioning] = useState(false);
    const stepMotion = useRef(new Animated.Value(1)).current;
    const direction = useRef(1);
    const offsets = useRef<number[]>([]);
    const seenExamples = useRef(new Set<ProductTourStep["id"]>());
    const step = PRODUCT_TOUR_STEPS[stepIndex];
    const lastStep = stepIndex === PRODUCT_TOUR_STEPS.length - 1;
    const stepLabel = `사용법 ${stepIndex + 1}/${PRODUCT_TOUR_STEPS.length}`;

    const accent = actions[mode].accent;
    const playExample = !seenExamples.current.has(step.id);

    useLayoutEffect(() => {
        if (!transitioning) return;
        if (reduceMotion) {
            stepMotion.setValue(1);
            setTransitioning(false);
            return;
        }
        const animation = Animated.timing(stepMotion, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
            isInteraction: false,
        });
        animation.start(({ finished }) => {
            if (finished) setTransitioning(false);
        });
        return () => animation.stop();
    }, [reduceMotion, stepIndex, stepMotion, transitioning]);

    const moveToStep = (nextIndex: number) => {
        if (transitioning || nextIndex < 0 || nextIndex >= PRODUCT_TOUR_STEPS.length) return;
        direction.current = nextIndex > stepIndex ? 1 : -1;
        stepMotion.setValue(reduceMotion ? 1 : 0);
        setTransitioning(!reduceMotion);
        setStepIndex(nextIndex);
    };

    const openCalendar = () => router.dismissTo("/schedule");
    return (
        <View style={[
            styles.root,
            {
                backgroundColor: mode === "dark" ? colors.background : "#F8F9FB",
                paddingTop: insets.top + 8,
                paddingBottom: Math.max(insets.bottom, 16),
            },
        ]}>
            <StatusBar barStyle={mode === "dark" ? "light-content" : "dark-content"} />
            <View style={styles.topRow}>
                <View style={styles.brandGroup}>
                    {stepIndex > 0 ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="이전 사용법 보기"
                            disabled={transitioning}
                            onPress={() => moveToStep(stepIndex - 1)}
                            style={styles.back}
                        >
                            <Ionicons name="chevron-back-outline" size={22} color={colors.textPrimary} />
                        </Pressable>
                    ) : null}
                    <Text maxFontSizeMultiplier={1.5} style={[styles.brand, { color: colors.textPrimary }]}>NoLate 사용법</Text>
                </View>
                <View style={styles.topTrailing}>
                    {!lastStep && (
                        <Pressable accessibilityRole="button" accessibilityLabel="사용법 건너뛰고 NoLate 시작하기" onPress={openCalendar} style={styles.skip}>
                            <Text maxFontSizeMultiplier={1.5} style={[styles.skipText, { color: colors.textSecondary }]}>건너뛰기</Text>
                        </Pressable>
                    )}
                </View>
            </View>

            <View style={styles.progress}>
                <View style={styles.progressLabels}>
                    <Text style={[styles.stepCount, { color: accent }]}>{lastStep ? "출발 준비" : "빠른 일정"}</Text>
                    <Text accessibilityLabel={stepLabel} maxFontSizeMultiplier={1.5} style={[styles.stepCount, { color: colors.textSecondary }]}>
                        {stepIndex + 1} / {PRODUCT_TOUR_STEPS.length}
                    </Text>
                </View>
                <View style={styles.progressTrack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {PRODUCT_TOUR_STEPS.map((item, index) => (
                        <View key={item.id} style={[styles.progressSegment, { backgroundColor: index <= stepIndex ? accent : colors.border }]} />
                    ))}
                </View>
            </View>

            <Animated.View style={[
                styles.body,
                {
                    opacity: stepMotion,
                    transform: [{ translateX: stepMotion.interpolate({
                        inputRange: [0, 1],
                        outputRange: [direction.current * 18, 0],
                    }) }],
                },
            ]}>
                <TourPage
                    key={step.id}
                    step={step}
                    initialScrollY={offsets.current[stepIndex] ?? 0}
                    saveScrollY={y => { offsets.current[stepIndex] = y; }}
                    reduceMotion={reduceMotion}
                    playExample={playExample}
                    markExamplePlayed={() => { seenExamples.current.add(step.id); }}
                />
            </Animated.View>

            <View style={styles.footer}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={getProductTourButtonLabel(stepIndex)}
                    accessibilityState={{ disabled: transitioning }}
                    disabled={transitioning}
                    onPress={lastStep ? openCalendar : () => moveToStep(stepIndex + 1)}
                    style={({ pressed }) => [styles.primary, actionFill(pressed)]}
                >
                    <Text maxFontSizeMultiplier={1.85} style={styles.primaryText}>{getProductTourButtonLabel(stepIndex)}</Text>
                    <Ionicons name={lastStep ? "checkmark-outline" : "arrow-forward-outline"} size={19} color="#FFFFFF" />
                </Pressable>
            </View>
        </View>
    );
}

const inputMethods = [
    { icon: "text-outline", label: "텍스트" },
    { icon: "image-outline", label: "사진" },
    { icon: "mic-outline", label: "음성" },
] as const;

function TourPage({ step, initialScrollY, saveScrollY, reduceMotion, playExample, markExamplePlayed }: {
    step: ProductTourStep;
    initialScrollY: number;
    saveScrollY: (y: number) => void;
    reduceMotion: boolean;
    playExample: boolean;
    markExamplePlayed: () => void;
}) {
    const { colors, mode } = useTheme();
    const { fontScale } = useWindowDimensions();
    const largeText = fontScale > 1.35;
    const offset = useRef({ x: 0, y: initialScrollY }).current;
    const heading = useRef<Text>(null);
    const exampleHeading = useRef<Text>(null);
    const exampleInput = useRef<Text>(null);
    const exampleResult = useRef<Text>(null);
    const routeSummary = useRef<View>(null);
    const accent = actions[mode].accent;
    const card = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }];
    const [replay, setReplay] = useState(0);
    const replayAfterScroll = useRef(false);
    const scroll = useRef<ScrollView>(null);
    const viewportHeight = useRef(0);
    const contentHeight = useRef(0);
    const positioned = useRef(false);
    const [readyToFocus, setReadyToFocus] = useState(false);
    const scrollY = useRef(initialScrollY);
    const exampleTop = useRef(0);
    const sample = useRef({ y: 0, height: 0 });
    const [exampleVisible, setExampleVisible] = useState(false);
    const autoPlay = useRef(playExample).current;
    const markPlayed = useRef(markExamplePlayed).current;
    const exampleMotion = useRef(new Animated.Value(1)).current;
    const didAutoPlay = useRef(false);
    const quick = step.id === "quick";
    const departureExampleDuration = 400;

    useEffect(() => {
        if (!readyToFocus) return;
        let cancelled = false;
        const frame = requestAnimationFrame(() => {
            if (scrollY.current === 0) {
                if (heading.current) AccessibilityInfo.sendAccessibilityEvent?.(heading.current, "focus");
                return;
            }
            const viewport = scroll.current?.getNativeScrollRef();
            const anchors = [heading.current, exampleHeading.current, exampleInput.current, exampleResult.current, routeSummary.current];
            viewport?.measureInWindow((_x, viewportY, _width, height) => {
                const focusVisibleAnchor = (index: number) => {
                    if (cancelled || index === anchors.length) return;
                    const anchor = anchors[index];
                    if (!anchor) return focusVisibleAnchor(index + 1);
                    anchor.measureInWindow((_left, y, _anchorWidth, anchorHeight) => {
                        if (cancelled) return;
                        if (anchorHeight > 0 && y >= viewportY && y + anchorHeight <= viewportY + height) {
                            AccessibilityInfo.sendAccessibilityEvent?.(anchor, "focus");
                        } else {
                            focusVisibleAnchor(index + 1);
                        }
                    });
                };
                focusVisibleAnchor(0);
            });
        });
        return () => {
            cancelled = true;
            cancelAnimationFrame(frame);
        };
    }, [readyToFocus]);

    const restoreScrollPosition = () => {
        if (positioned.current || viewportHeight.current <= 0 || contentHeight.current <= 0) return;
        positioned.current = true;
        const y = Math.min(initialScrollY, Math.max(0, contentHeight.current - viewportHeight.current));
        scrollY.current = y;
        if (initialScrollY > 0) scroll.current?.scrollTo({ y, animated: false });
        saveScrollY(y);
        setReadyToFocus(true);
    };

    const checkExampleVisibility = () => {
        const top = exampleTop.current + sample.current.y;
        const visible = Math.min(top + sample.current.height, scrollY.current + viewportHeight.current)
            - Math.max(top, scrollY.current);
        if (sample.current.height > 0 && visible >= Math.min(sample.current.height * 0.9, viewportHeight.current * 0.9) && viewportHeight.current > 0) {
            setExampleVisible(true);
            if (replayAfterScroll.current) {
                replayAfterScroll.current = false;
                setReplay(value => value + 1);
            }
        }
    };

    const replayExample = () => {
        const top = exampleTop.current + sample.current.y;
        const endOffset = top + sample.current.height - viewportHeight.current + 10;
        const target = Math.min(top, endOffset);
        if (largeText) {
            if (endOffset > scrollY.current) scroll.current?.scrollTo({ y: target, animated: false });
        } else {
            const clamped = Math.max(0, Math.min(target, contentHeight.current - viewportHeight.current));
            if (clamped > scrollY.current && scroll.current) {
                replayAfterScroll.current = true;
                scroll.current.scrollTo({ y: clamped, animated: false });
                return;
            }
        }
        setReplay(value => value + 1);
    };

    useEffect(() => {
        if (reduceMotion) {
            replayAfterScroll.current = false;
            exampleMotion.setValue(1);
            if (exampleVisible) {
                didAutoPlay.current = true;
                markPlayed();
            }
            return;
        }
        if (replay === 0 && (!autoPlay || !exampleVisible || didAutoPlay.current)) return;
        didAutoPlay.current = true;
        markPlayed();
        exampleMotion.setValue(0);
        const animation = Animated.timing(exampleMotion, {
            toValue: 1,
            duration: quick ? 480 : departureExampleDuration,
            easing: Easing.linear,
            useNativeDriver: true,
            isInteraction: false,
        });
        animation.start();
        return () => animation.stop();
    }, [autoPlay, departureExampleDuration, exampleMotion, exampleVisible, markPlayed, quick, reduceMotion, replay]);

    const highlightColor = mode === "dark" ? "#2B4165" : "#DDE9FF";
    const restingColor = mode === "dark" ? "#223450" : "#EBF2FF";
    const inputHighlight = exampleMotion.interpolate({
        inputRange: [0, 0.25, 0.5, 1],
        outputRange: [restingColor, highlightColor, restingColor, restingColor],
    });
    const titleHighlight = exampleMotion.interpolate({
        inputRange: [0, 0.5, 0.75, 1],
        outputRange: [restingColor, restingColor, highlightColor, restingColor],
    });
    const departureReveal = exampleMotion.interpolate({
        inputRange: [0, DEPARTURE_CLOCK_REVEAL_MS / departureExampleDuration],
        outputRange: [0, 1],
        extrapolate: "clamp",
    });

    return (
        <ScrollView
            ref={scroll}
            testID={`product-tour-page-${step.id}`}
            contentOffset={offset}
            onLayout={event => {
                viewportHeight.current = event.nativeEvent.layout.height;
                restoreScrollPosition();
                checkExampleVisibility();
            }}
            onContentSizeChange={(_width, height) => {
                contentHeight.current = height;
                restoreScrollPosition();
                checkExampleVisibility();
            }}
            onScroll={event => {
                if (!positioned.current) return;
                scrollY.current = Math.max(0, event.nativeEvent.contentOffset.y);
                saveScrollY(scrollY.current);
                checkExampleVisibility();
            }}
            scrollEventThrottle={16}
            contentContainerStyle={styles.page}
            showsVerticalScrollIndicator={fontScale > 1.45}
        >
            <View style={styles.copy}>
                <Text ref={heading} accessible accessibilityRole="header" maxFontSizeMultiplier={2}
                    lineBreakStrategyIOS="hangul-word" style={[styles.title, { color: colors.textPrimary }]}>
                    {step.title}
                </Text>
                <Text maxFontSizeMultiplier={1.9} lineBreakStrategyIOS="hangul-word" style={[styles.description, { color: colors.textSecondary }]}>
                    {step.description}
                </Text>
            </View>
            <View style={styles.example} onLayout={event => {
                exampleTop.current = event.nativeEvent.layout.y;
                checkExampleVisibility();
            }}>
                <View style={styles.exampleHeading}>
                    <Text ref={exampleHeading} accessible accessibilityRole="header" maxFontSizeMultiplier={1.75} style={[styles.exampleLabel, { color: colors.textSecondary }]}>{quick ? "입력 예시" : "일정 상세 예시"}</Text>
                    {!reduceMotion && (
                        <Pressable accessibilityRole="button" accessibilityLabel="예시 다시 보기" onPress={replayExample} style={styles.replay}>
                            <Ionicons accessible={false} name="refresh-outline" size={17} color={accent} />
                            <Text maxFontSizeMultiplier={1.75} style={[styles.replayText, { color: accent }]}>예시 다시 보기</Text>
                        </Pressable>
                    )}
                </View>
                {quick ? (
                    <>
                        <View style={[card, styles.inputCard]}>
                            <View style={[styles.methods, { backgroundColor: colors.surface2 }]}>
                                {inputMethods.map(({ icon, label }, index) => (
                                    <View key={label} style={[styles.method, index === 0 && { backgroundColor: colors.surface }]}>
                                        <Ionicons accessible={false} name={icon} size={16} color={index === 0 ? accent : colors.textSecondary} />
                                        <Text maxFontSizeMultiplier={1.65} style={[styles.methodText, { color: index === 0 ? accent : colors.textSecondary }]}>{label}</Text>
                                    </View>
                                ))}
                            </View>
                            <Text ref={exampleInput} maxFontSizeMultiplier={1.9} style={[styles.exampleDetail, { color: colors.textPrimary }]}>
                                8월 8일 낮 12시 <Animated.Text style={[styles.match, { color: accent, backgroundColor: inputHighlight }]}>{EXAMPLE_TITLE}</Animated.Text>, 서울역에서 출발
                            </Text>
                        </View>
                        <Ionicons accessible={false} name="arrow-down-outline" size={18} color={accent} style={styles.exampleArrow} />
                        <Animated.View onLayout={event => {
                            sample.current = event.nativeEvent.layout;
                            checkExampleVisibility();
                        }} style={[card, styles.previewCard, {
                            opacity: exampleMotion.interpolate({ inputRange: [0, 0.29, 0.92, 1], outputRange: [0.72, 0.72, 1, 1] }),
                            transform: [
                                { perspective: 640 },
                                { rotateX: exampleMotion.interpolate({ inputRange: [0, 0.29, 0.92, 1], outputRange: ["7deg", "7deg", "0deg", "0deg"] }) },
                                { translateY: exampleMotion.interpolate({ inputRange: [0, 0.29, 0.92, 1], outputRange: [6, 6, 0, 0] }) },
                            ],
                        }]}>
                            <Text ref={exampleResult} accessible accessibilityRole="header" style={[styles.exampleLabel, { color: accent }]}>일정 미리보기</Text>
                            <Text maxFontSizeMultiplier={2} style={[styles.exampleText, { color: accent }]}><Animated.Text style={{ backgroundColor: titleHighlight }}>{EXAMPLE_TITLE}</Animated.Text></Text>
                            <Text maxFontSizeMultiplier={1.9} style={[styles.exampleDetail, { color: colors.textPrimary }]}>
                                <Text style={{ color: colors.textSecondary }}>일시  </Text>8월 8일 · 오후 12시 – 1시
                            </Text>
                            <Text maxFontSizeMultiplier={1.9} style={[styles.exampleDetail, { color: colors.textPrimary }]}>
                                <Text style={{ color: colors.textSecondary }}>장소  </Text>강남역
                            </Text>
                        </Animated.View>
                    </>
                ) : (
                    <View onLayout={event => {
                        sample.current = event.nativeEvent.layout;
                        checkExampleVisibility();
                    }} style={styles.routeExample}>
                        <View style={[card, styles.routeCopy]}>
                            <Text style={[styles.exampleDetail, { color: colors.textSecondary }]}>8월 8일</Text>
                            <Text style={[styles.exampleText, { color: colors.textPrimary }]}>오후 12시 – 1시</Text>
                        </View>
                        <View ref={routeSummary} style={[card, styles.routeCopy]}>
                            <View style={styles.departureHeading}>
                                <Text style={[styles.exampleLabel, { color: colors.textSecondary }]}>예상 출발</Text>
                                <Text style={[typography.caption, { color: colors.textSecondary }]}>대중교통 36분</Text>
                            </View>
                            <Animated.View testID="tour-departure-clock" style={!reduceMotion && {
                                opacity: departureReveal.interpolate({ inputRange: [0, 1], outputRange: [0.68, 1] }),
                                transform: [{ translateY: departureReveal.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }],
                            }}>
                                <Text ref={exampleResult} accessibilityLabel="오전 11시 24분" style={[styles.departureTime, { color: colors.textPrimary }]}>오전 11:24</Text>
                            </Animated.View>
                            <Text style={[typography.value, { color: colors.textPrimary }]}>서울역 → 강남역</Text>
                            <View style={styles.routeHint}>
                                <Ionicons accessible={false} name="notifications-outline" size={16} color={colors.textSecondary} />
                                <Text style={[typography.caption, { flexShrink: 1, color: colors.textSecondary }]}>출발 5분 전 지도 확인 · 출발 시 푸시 알림</Text>
                            </View>
                            <View accessible accessibilityLabel="길안내 앱 선택 버튼 예시" style={[styles.previewAction, { backgroundColor: actions.primary }]}>
                                <Ionicons accessible={false} name="map-outline" size={18} color={actions.onPrimary} />
                                <Text style={[typography.value, { flexShrink: 1, color: actions.onPrimary }]}>길안내 앱 선택</Text>
                            </View>
                        </View>
                    </View>
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, paddingHorizontal: 22 },
    topRow: { minHeight: 50, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    brandGroup: { flex: 1, paddingHorizontal: 72, flexDirection: "row", alignItems: "center", justifyContent: "center" },
    back: { position: "absolute", left: 0, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    brand: { fontSize: 17, fontWeight: "700", textAlign: "center", flexShrink: 1 },
    stepCount: { fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] },
    topTrailing: { position: "absolute", right: 0 },
    skip: { minHeight: 44, alignItems: "flex-end", justifyContent: "center" },
    skipText: { fontSize: 13, fontWeight: "600" },
    progress: { gap: 7, paddingVertical: 7 },
    progressLabels: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
    progressTrack: { flexDirection: "row", gap: 4 },
    progressSegment: { height: 3, borderRadius: 2, flex: 1 },
    body: { flex: 1, minHeight: 0 },
    page: { width: "100%", maxWidth: 480, alignSelf: "center", paddingTop: 14, paddingBottom: 20, gap: 10 },
    copy: { gap: 8 },
    title: { ...typography.pageTitle, letterSpacing: -0.65 },
    description: typography.body,
    example: { gap: 8 },
    exampleHeading: { minHeight: 44, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
    replay: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 },
    replayText: { flexShrink: 1, fontSize: 13, fontWeight: "700" },
    card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
    inputCard: { padding: 12, gap: 8 },
    previewCard: { padding: 13, gap: 5 },
    methods: { flexDirection: "row", flexWrap: "wrap", borderRadius: 10, padding: 3, gap: 3 },
    method: { flexGrow: 1, minHeight: 34, paddingHorizontal: 4, borderRadius: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
    methodText: { fontSize: 12, fontWeight: "700" },
    match: { fontWeight: "700" },
    exampleLabel: { fontSize: 13, fontWeight: "700" },
    exampleText: { fontSize: 18, fontWeight: "700" },
    exampleDetail: { fontSize: 14, fontWeight: "500" },
    exampleArrow: { alignSelf: "center" },
    routeExample: { gap: 12 },
    routeCopy: { padding: 16, gap: 8 },
    departureHeading: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
    departureTime: { fontSize: 27, fontWeight: "700", fontVariant: ["tabular-nums"] },
    routeHint: { flexDirection: "row", alignItems: "center", gap: 6 },
    previewAction: { minHeight: 44, borderRadius: 12, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, padding: 10, marginTop: 6 },
    footer: { paddingTop: 9 },
    primary: { ...buttonStyles.primary, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", gap: 8 },
    primaryText: { ...buttonStyles.primaryText, flexShrink: 1 },
});
