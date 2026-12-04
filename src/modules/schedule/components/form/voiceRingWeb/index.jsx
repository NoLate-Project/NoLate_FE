import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { VoiceRing } from "voice-ring";

let microphoneLevel = 0;
let listening = false;
let setRingListening;
const readLevel = () => microphoneLevel;
const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
const notifyApp = message => window.ReactNativeWebView?.postMessage(message);

window.setNoLateVoiceRingInput = (level, active) => {
  if (Number.isFinite(level)) {
    microphoneLevel = Math.max(0, Math.min(1, level));
  }
  if (listening !== active) {
    listening = active;
    setRingListening?.(listening);
  }
};

window.addEventListener("error", () => notifyApp("voice-ring-error"));

function NoLateVoiceRing() {
  const [active, setActive] = useState(listening);
  useEffect(() => {
    setRingListening = setActive;
    notifyApp("voice-ring-ready");
    return () => {
      setRingListening = undefined;
    };
  }, []);

  return (
    <VoiceRing
      type="ring"
      state={active ? "listening" : "idle"}
      paused={!active}
      size={120}
      level={readLevel}
      theme={theme}
      color={theme === "dark" ? "#79AAFF" : "#3478FC"}
      hoverBend={false}
      idle={0}
      threshold={0.06}
      style={{ opacity: active ? 1 : 0 }}
      opts={{ rings: 4, lean: 0.44, radius: 0.60, halo: 0.27 }}
    />
  );
}

createRoot(document.getElementById("ring"), {
  onUncaughtError: () => notifyApp("voice-ring-error"),
}).render(<NoLateVoiceRing />);
