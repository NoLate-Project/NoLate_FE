import React, { useLayoutEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { useSystemReduceMotion } from "../../../performance/useSystemReduceMotion";
import { useTheme } from "../../../theme/ThemeContext";
import { CURRENT_TIME_MOTION, formatCalendarCurrentTime } from "../../calendarMotion";
import styles from "./ScheduleAgendaViews.styles";

type Props = { now: Date; before?: boolean; after?: boolean; pinned?: boolean };

export default function AgendaNowLine({ now, before = false, after = false, pinned = false }: Props) {
    const { colors, mode } = useTheme();
    const reduceMotion = useSystemReduceMotion();
    const color = mode === "dark" ? "#FF6961" : "#B42318";
    const period = now.getHours() < 12 ? "오전" : "오후";
    const clock = formatCalendarCurrentTime(now);
    const minute = Math.floor(now.getTime() / 60_000);
    const previous = useRef({ minute, clock });
    const progress = useRef(new Animated.Value(1)).current;
    const [leavingClock, setLeavingClock] = useState<string | null>(null);

    useLayoutEffect(() => {
        const last = previous.current;
        previous.current = { minute, clock };
        if (reduceMotion || minute !== last.minute + 1) {
            progress.setValue(1);
            setLeavingClock(null);
            return;
        }

        setLeavingClock(last.clock);
        progress.setValue(0);
        const motion = Animated.timing(progress, {
            toValue: 1,
            duration: CURRENT_TIME_MOTION.minuteStepDurationMs,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
            isInteraction: false,
        });
        motion.start(({ finished }) => { if (finished) setLeavingClock(null); });
        return () => motion.stop();
    }, [clock, minute, progress, reduceMotion]);

    const lift = progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
    const leave = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });
    const fadeOut = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

    return (
        <View accessible accessibilityLabel={`현재 시각 ${period} ${clock}`} testID="agenda-now-line"
            style={[styles.nowRow, pinned && styles.nowPinned]}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.nowTimeColumn}>
                <Text maxFontSizeMultiplier={1.35} numberOfLines={1} style={[styles.nowTime, { color }]}>{period}</Text>
                <View style={styles.nowClockClip}>
                    <Animated.Text maxFontSizeMultiplier={1.35} numberOfLines={1}
                        style={[styles.nowTime, { color, opacity: progress, transform: [{ translateY: lift }] }]}>
                        {clock}
                    </Animated.Text>
                    {leavingClock !== null ? (
                        <Animated.Text maxFontSizeMultiplier={1.35} numberOfLines={1}
                            style={[StyleSheet.absoluteFill, styles.nowTime, { color, opacity: fadeOut, transform: [{ translateY: leave }] }]}>
                            {leavingClock}
                        </Animated.Text>
                    ) : null}
                </View>
            </View>
            <View style={styles.nowRail}>
                {(before || after) && <View style={[styles.nowConnector, { backgroundColor: colors.border, top: before ? 0 : "50%", bottom: after ? 0 : "50%" }]} />}
                <View style={[styles.nowDot, { backgroundColor: color }]} />
            </View>
            <View testID="agenda-now-rule" style={[styles.nowLine, { backgroundColor: color }]} />
        </View>
    );
}
