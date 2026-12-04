export function isCalendarImportManagementEntry({
    source,
    isCurationCompleted,
}: {
    source?: string | string[];
    isCurationCompleted: boolean;
}): boolean {
    const normalizedSource = (Array.isArray(source) ? source[0] : source)?.trim();
    return normalizedSource === "profile" && isCurationCompleted;
}

export function shouldConsumeCalendarImportHardwareBack({
    busy,
    canGoBack,
}: {
    busy: boolean;
    canGoBack: boolean;
}): boolean {
    return busy || canGoBack;
}

/** 가져온 일정을 바로 볼 수 있도록 완료 화면은 캘린더로 연결한다. */
export function getCalendarImportCompletionRoute(isManagementEntry: boolean, completedImport = false):
    | "/onboarding/product-tour"
    | "/schedule" {
    return isManagementEntry || completedImport ? "/schedule" : "/onboarding/product-tour";
}
