import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Reanimated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

const RING_SIZE = 56;
const HALO_SIZE = 62;
const meterEasing = Easing.out(Easing.quad);

/** 정지 버튼을 고정하고 기존 마이크 음량으로 링의 윤곽과 후광만 움직인다. */
export default function QuickScheduleVoiceRing({ color, level }: { color: string; level: number }) {
  const reduceMotion = useReducedMotion();
  const response = useSharedValue(0);
  const previousTarget = useRef(0);
  const target = Math.max(0, Math.min(1, (level - 0.06) / 0.94));

  useEffect(() => {
    if (reduceMotion) {
      response.value = 0;
      previousTarget.current = 0;
      return;
    }
    const duration = target >= previousTarget.current ? 95 : 215;
    previousTarget.current = target;
    response.value = withTiming(target, {
      duration,
      easing: meterEasing,
      reduceMotion: ReduceMotion.System,
    });
  }, [reduceMotion, response, target]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.10 + response.value * 0.17,
    transform: [{ scale: 1 + response.value * 0.30 }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.50 + response.value * 0.40,
    transform: [
      { scaleX: 1 + response.value * 0.28 },
      { scaleY: 1 + response.value * 0.16 },
    ],
  }));

  return (
    <View
      testID="quick-schedule-voice-ring"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.layer}
    >
      <Reanimated.View
        testID="quick-schedule-voice-ring-halo"
        style={[styles.halo, { backgroundColor: color }, haloStyle]}
      />
      <Reanimated.View
        testID="quick-schedule-voice-ring-outline"
        style={[styles.ring, { borderColor: color }, ringStyle]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  halo: { position: "absolute", width: HALO_SIZE, height: HALO_SIZE, borderRadius: HALO_SIZE / 2 },
  ring: { width: RING_SIZE, height: RING_SIZE, borderRadius: RING_SIZE / 2, borderWidth: 2 },
});
