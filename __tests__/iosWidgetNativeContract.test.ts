export {};

const fs = jest.requireActual("fs") as {
    readFileSync(filePath: string, encoding: string): string;
};

const read = (relativePath: string) => fs.readFileSync(relativePath, "utf8");

describe("iOS NoLate home and lock screen widget native contract", () => {
    const appGroup = "group.com.anonymous.nolatefe";
    const snapshotKey = "nolate.widget.snapshot.v1";
    const widgetKind = "NoLateScheduleWidget";

    const appConfig = JSON.parse(read("app.json")) as {
        ios: { entitlements: Record<string, string[]> };
    };
    const appEntitlements = read("ios/NoLateFE/NoLateFE.entitlements");
    const widgetEntitlements = read("ios/NoLateWidget/NoLateWidget.entitlements");
    const widgetBundle = read("ios/NoLateWidget/NoLateWidgetBundle.swift");
    const widgetUI = read("ios/NoLateWidget/NoLateWidget.swift");
    const widgetSnapshot = read("ios/NoLateWidget/NoLateWidgetSnapshot.swift");
    const sharedSnapshot = read("ios/NoLateWidget/NoLateWidgetSharedSnapshot.swift");
    const nativeBridge = read("ios/NoLateFE/NoLateWidgetModule.swift");
    const nativeBridgeExport = read("ios/NoLateFE/NoLateWidgetModule.m");
    const widgetInfo = read("ios/NoLateWidget/Info.plist");
    const privacyManifest = read("ios/NoLateWidget/PrivacyInfo.xcprivacy");
    const xcodeProject = read("ios/NoLateFE.xcodeproj/project.pbxproj");
    const widgetScheme = read(
        "ios/NoLateFE.xcodeproj/xcshareddata/xcschemes/NoLateWidget.xcscheme",
    );

    it("shares one versioned App Group snapshot contract between app and widget", () => {
        expect(
            appConfig.ios.entitlements["com.apple.security.application-groups"],
        ).toContain(appGroup);
        expect(appEntitlements).toContain(appGroup);
        expect(widgetEntitlements).toContain(appGroup);
        expect(sharedSnapshot).toContain(`appGroupIdentifier = "${appGroup}"`);
        expect(sharedSnapshot).toContain(`snapshotKey = "${snapshotKey}"`);
        expect(sharedSnapshot).toContain("containerURL(forSecurityApplicationGroupIdentifier: appGroupIdentifier)");
        expect(widgetSnapshot).toContain("NoLateWidgetSharedSnapshot.read(at: url");
        expect(nativeBridge).toContain("NoLateWidgetSharedSnapshot.write(data, at: url)");
        expect(nativeBridge).toContain("NoLateWidgetSharedSnapshot.write(Data(), at: url)");
        expect(xcodeProject.match(/NoLateWidgetSharedSnapshot\.swift in Sources \*\/,/g)).toHaveLength(2);
        expect(widgetSnapshot).toContain("snapshot.version == 1");
        expect(nativeBridge).toContain("version.intValue == 1");
    });

    it("registers, embeds and reloads the WidgetKit extension", () => {
        expect(widgetBundle).toContain("@main");
        expect(widgetBundle).toContain(widgetKind);
        expect(widgetInfo).toContain("com.apple.widgetkit-extension");
        expect(xcodeProject).toContain("NoLateWidget.appex in Embed App Extensions");
        expect(xcodeProject).toContain("NoLateWidgetSnapshot.swift in Sources");
        expect(xcodeProject).toContain("NoLateWidgetModule.swift in Sources");
        expect(nativeBridge).toContain(`widgetKind = "${widgetKind}"`);
        expect(nativeBridge).toContain("WidgetCenter.shared.reloadTimelines");
        expect(nativeBridgeExport).toContain("RCT_EXTERN_MODULE(NoLateWidget, NSObject)");
        expect(nativeBridgeExport).toContain("writeSnapshot:");
        expect(nativeBridgeExport).toContain("clearSnapshot:");
    });

    it("runs the extension through SpringBoard for WidgetKit simulator debugging", () => {
        expect(widgetScheme).toContain("<RemoteRunnable");
        expect(widgetScheme).toContain('BundleIdentifier = "com.apple.springboard"');
        expect(widgetScheme).toContain('key = "_XCWidgetKind"');
        expect(widgetScheme).toContain(`value = "${widgetKind}"`);
        expect(widgetScheme).toContain('key = "_XCWidgetFamily"');
    });

    it("supports all designed families and opens the selected schedule", () => {
        expect(widgetUI).toContain(".systemSmall");
        expect(widgetUI).toContain(".systemMedium");
        expect(widgetUI).toContain(".systemLarge");
        expect(widgetUI).toContain(".accessoryCircular");
        expect(widgetUI).toContain(".accessoryRectangular");
        expect(widgetUI).toContain(".accessoryInline");
        expect(widgetSnapshot).toContain('components.scheme = "nolate"');
        expect(widgetSnapshot).toContain('components.host = "schedule"');
        expect(widgetSnapshot).toContain('components.path = "/\\(id)"');
    });

    it("puts the date before long all-day titles on the one-line lock screen", () => {
        expect(widgetUI).toContain(String.raw`? "\(NoLateWidgetFormatting.lockHeadline(schedule, now: entry.date, compactDate: true)) · \(schedule.title)"`);
        expect(widgetUI).toContain(String.raw`"\(day(start, now: now, compact: compactDate)) · 종일"`);
    });

    it("routes the quick-create widget into the existing schedule composer", () => {
        const controller = read("src/modules/schedule/hooks/useScheduleIndexController.tsx");
        const quickCalendar = read("ios/NoLateWidget/NoLateQuickCalendarCard.swift");
        expect(widgetBundle).toContain("NoLateQuickScheduleWidget()");
        expect(widgetUI).toContain("NoLateQuickCalendarLinks.compose");
        expect(quickCalendar).toContain('static let compose = URL(string: "nolate://schedule?quickAdd=1")');
        expect(quickCalendar).toContain("Link(destination: NoLateQuickCalendarLinks.compose)");
        expect(controller).toContain("params.quickAdd === '1'");
        expect(controller).toContain("router.setParams({ quickAdd: undefined, quickMode: undefined, chooseInput: undefined })");
    });

    it("declares the required-reason API used for the shared UserDefaults store", () => {
        expect(privacyManifest).toContain("NSPrivacyAccessedAPICategoryUserDefaults");
        expect(privacyManifest).toContain("1C8F.1");
    });
});
