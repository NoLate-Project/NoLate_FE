import React from "react";
import { Platform, requireNativeComponent, UIManager, View, type ViewProps } from "react-native";
import Reanimated, { type SharedValue, useAnimatedProps, useAnimatedStyle } from "react-native-reanimated";

type NativeBlurProps = ViewProps & {
    strength?: number;
    selectedTop: number;
    weekHeight: number;
    calendarColor: string;
    contentKey: string;
};

const nativeViewName = "NoLateCalendarWeekBlur";
const NativeWeekBlur = Platform.OS === "ios" && UIManager.getViewManagerConfig(nativeViewName)
    ? Reanimated.createAnimatedComponent(requireNativeComponent<NativeBlurProps>(nativeViewName))
    : null;

type Props = {
    children: React.ReactNode;
    selectedTop: number;
    weekHeight: number;
    monthHeight: number;
    focus?: SharedValue<number>;
    backgroundColor: string;
    contentKey: string;
};

export function CalendarWeekBlur({
    children, selectedTop, weekHeight, monthHeight, focus, backgroundColor, contentKey,
}: Props) {
    const activeFocus = selectedTop >= 0 ? focus : undefined;
    const animatedProps = useAnimatedProps(() => ({ strength: activeFocus?.value ?? 0 }));
    const fade = useAnimatedStyle(() => {
        const t = Math.max(0, Math.min(1, ((activeFocus?.value ?? 0) - 0.16) / 0.8));
        return { opacity: t * t * (3 - 2 * t) };
    });

    if (NativeWeekBlur && focus) {
        return (
            <NativeWeekBlur style={{ height: monthHeight }} selectedTop={selectedTop}
                weekHeight={weekHeight} calendarColor={backgroundColor}
                contentKey={contentKey} animatedProps={animatedProps}>
                {children}
            </NativeWeekBlur>
        );
    }

    const selectedBottom = selectedTop + weekHeight;
    return (
        <View>
            {children}
            {activeFocus && [
                { top: 0, height: selectedTop },
                { top: selectedBottom, height: monthHeight - selectedBottom },
            ].filter(band => band.height > 0).map(band => (
                <Reanimated.View key={band.top} pointerEvents="none" accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants" style={[
                        { position: "absolute", left: 0, right: 0, top: band.top, height: band.height, backgroundColor }, fade,
                    ]} />
            ))}
        </View>
    );
}
