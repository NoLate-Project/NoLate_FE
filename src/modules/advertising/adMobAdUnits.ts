const ADMOB_AD_UNIT_ID_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;

export const IOS_ROUTE_DETAIL_INTERSTITIAL_AD_UNIT_ID =
    "ca-app-pub-6334753209593250/7417557605";

export const IOS_SCHEDULE_BANNER_AD_UNIT_ID =
    "ca-app-pub-6334753209593250/2647845959";

export function resolveProductionRouteDetailAdUnitId(
    platform: string,
    configuredAndroidAdUnitId?: string,
): string | undefined {
    if (platform === "ios") {
        return IOS_ROUTE_DETAIL_INTERSTITIAL_AD_UNIT_ID;
    }
    if (platform !== "android") {
        return undefined;
    }

    const candidate = configuredAndroidAdUnitId?.trim();
    return candidate && ADMOB_AD_UNIT_ID_PATTERN.test(candidate) ? candidate : undefined;
}

/** Banner inventory must use its own ad unit, never an interstitial or App ID. */
export function resolveProductionBannerAdUnitId(platform: string, ios?: string, android?: string): string | undefined {
    const candidate = (platform === "ios"
        ? (ios?.trim() || IOS_SCHEDULE_BANNER_AD_UNIT_ID)
        : platform === "android" ? android : undefined)?.trim();
    return candidate && ADMOB_AD_UNIT_ID_PATTERN.test(candidate) ? candidate : undefined;
}
