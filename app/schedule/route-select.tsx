import React from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
import { getRoutePlannerInitial } from "../../src/modules/schedule/routePlannerSession";

import { RouteSelectScreenContent } from "../../src/routeSupport/schedule/RouteSelectScreenContent";
import { useRouteSelectController } from "../../src/routeSupport/schedule/useRouteSelectController";
import { useScreenFirstPaintPerformance } from "../../src/modules/performance/useScreenFirstPaintPerformance";

/** 경로 선택 라우트에서 컨트롤러와 화면 표현을 연결한다. */
export default function RouteSelectScreen({
    sessionIdOverride,
}: {
    sessionIdOverride?: string;
} = {}) {
    useScreenFirstPaintPerformance('/schedule/route-select');
    const { sessionId } = useLocalSearchParams<{ sessionId?: string }>();
    const activeSession = sessionIdOverride ?? sessionId;
    if (!activeSession || !getRoutePlannerInitial(activeSession)) return <Redirect href="/schedule" />;
    return <AlarmPlaces sessionId={activeSession} />;
}
function AlarmPlaces({ sessionId }: { sessionId: string }) {
    const controller = useRouteSelectController({ sessionIdOverride: sessionId });
    return <RouteSelectScreenContent controller={controller} />;
}
