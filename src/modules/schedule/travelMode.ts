import type { TravelMode } from "./types";

export const TRAVEL_MODE_META: Record<TravelMode, { label: string }> = {
    CAR: { label: "자차" },
    TRANSIT: { label: "대중교통" },
    WALK: { label: "도보" },
    BIKE: { label: "자전거" },
    ETC: { label: "기타" },
};

export function getTravelModeLabel(mode?: TravelMode): string {
    if (!mode) return "이동수단 미지정";
    return TRAVEL_MODE_META[mode]?.label ?? "이동수단 미지정";
}
