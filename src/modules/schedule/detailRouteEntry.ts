import { getImportedTicket } from "./importedTicket";
import { resolveInitialRoutePointTarget } from "./routePointSelection";
import { hasPersistableScheduleRoute } from "./scheduleRouteTiming";
import type { ScheduleItem } from "./types";

/** 상세의 경로 버튼과 실제로 열리는 첫 화면이 같은 동작을 안내하도록 한다. */
export function detailRouteEntry(item: ScheduleItem, canEdit: boolean) {
    const { origin, destination } = item;
    if (canEdit && getImportedTicket(item.route)
        && !hasPersistableScheduleRoute(item.route, item.travelMinutes, origin, destination)) {
        return { screen: "editor", label: "일정 수정" } as const;
    }
    if (origin?.lat != null && origin.lng != null && destination?.lat != null && destination.lng != null) {
        return { screen: "route", label: "경로 확인" } as const;
    }
    const target = resolveInitialRoutePointTarget(origin, destination);
    return { screen: "route", label: target === "origin" ? "출발지 선택" : "도착지 선택" } as const;
}
