import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import type { WebView as WebViewHandle, WebViewMessageEvent } from "react-native-webview";

import QuickScheduleVoiceRing from "./QuickScheduleVoiceRing";
import voiceRingScript from "./voiceRingWeb/bundle.generated";

const WebView = (() => {
  if (Platform.OS !== "ios") return null;
  try {
    return (require("react-native-webview") as typeof import("react-native-webview")).WebView;
  } catch {
    return null;
  }
})();

type Props = { active: boolean; color: string; level: number; theme: "dark" | "light" };

function OfficialRing({ active, color, level, theme }: Props) {
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const ringView = useRef<WebViewHandle>(null);
  const source = useMemo(() => ({
    html: `<!doctype html><html data-theme="${theme}"><head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
      <style>html,body,#ring{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}canvas{display:block}</style>
      </head><body><div id="ring"></div><script>${voiceRingScript}</script></body></html>`,
  }), [theme]);

  useEffect(() => {
    if (status !== "ready") return;
    const value = active && Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
    ringView.current?.injectJavaScript(`window.setNoLateVoiceRingInput?.(${value},${active}); true;`);
  }, [active, level, status]);

  const onMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    if (nativeEvent.data === "voice-ring-ready") setStatus(current => current === "failed" ? current : "ready");
    if (nativeEvent.data === "voice-ring-error") setStatus("failed");
  };

  return (
    <>
      {active && status !== "ready" && <QuickScheduleVoiceRing color={color} level={level} />}
      {WebView && status !== "failed" && (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.host}
        >
          <WebView
            ref={ringView}
            testID="quick-schedule-official-voice-ring"
            source={source}
            originWhitelist={["*"]}
            onShouldStartLoadWithRequest={request => request.url === "about:blank"}
            onMessage={onMessage}
            onError={() => setStatus("failed")}
            onContentProcessDidTerminate={() => setStatus("failed")}
            scrollEnabled={false}
            bounces={false}
            style={styles.transparent}
            containerStyle={styles.transparent}
          />
        </View>
      )}
    </>
  );
}

export default function QuickScheduleOfficialVoiceRing(props: Props) {
  const reduceMotion = useReducedMotion();
  if (WebView && !reduceMotion) return <OfficialRing key={props.theme} {...props} />;
  return props.active ? <QuickScheduleVoiceRing color={props.color} level={props.level} /> : null;
}

const styles = StyleSheet.create({
  host: { position: "absolute", width: 120, height: 120, top: -17, left: -17 },
  transparent: { backgroundColor: "transparent" },
});
