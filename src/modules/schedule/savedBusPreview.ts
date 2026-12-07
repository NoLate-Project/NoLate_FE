import type { TransitBusPreview } from "../map/tmapApiCore";

export function isFreshSavedBusPreview(preview?: TransitBusPreview, now = Date.now()): preview is TransitBusPreview {
    if (!preview) return false;
    const source = Date.parse(preview.sourceUpdatedAt);
    return Date.parse(preview.departureAt) > now && source <= now && now - source < 120_000;
}
