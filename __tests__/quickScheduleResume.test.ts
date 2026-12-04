import { NativeModules, Platform } from "react-native";
import { getAuthMember } from "../src/modules/auth/authStorage";
import {
    beginQuickScheduleResume,
    clearQuickScheduleResume,
    readQuickScheduleResume,
    writeQuickScheduleResume,
} from "../src/modules/schedule/quickScheduleResume";

jest.mock("../src/modules/auth/authStorage", () => ({ getAuthMember: jest.fn() }));

describe("quick schedule resumption", () => {
    const originalPlatform = Platform.OS;
    const originalBridge = NativeModules.NoLateWidget;
    let stored: string | null;
    const store = {
        readQuickDraft: jest.fn(async () => stored),
        writeQuickDraft: jest.fn(async (json: string, _showActivity: boolean) => {
            stored = json;
            return true;
        }),
        clearQuickDraft: jest.fn(async () => { stored = null; return true; }),
    };

    beforeEach(() => {
        jest.clearAllMocks();
        stored = null;
        Platform.OS = "ios";
        NativeModules.NoLateWidget = store;
        jest.mocked(getAuthMember).mockResolvedValue({ id: 12 } as Awaited<ReturnType<typeof getAuthMember>>);
    });

    afterEach(() => {
        Platform.OS = originalPlatform;
        NativeModules.NoLateWidget = originalBridge;
    });

    it("restores the same member's draft in a new composer session", async () => {
        const draft = { source: "내일 성수역에서 회의" };
        await writeQuickScheduleResume(beginQuickScheduleResume(), 12, draft, true);
        await expect(readQuickScheduleResume(beginQuickScheduleResume())).resolves.toEqual({ owner: 12, draft });
        expect(store.writeQuickDraft).toHaveBeenCalledWith(expect.any(String), true);
    });

    it("clears a different member's draft and blocks pending writes on sign-out", async () => {
        const session = beginQuickScheduleResume();
        await writeQuickScheduleResume(session, 19, { source: "다른 계정" }, false);
        await expect(readQuickScheduleResume(session)).resolves.toEqual({ owner: 12, draft: null });
        expect(store.clearQuickDraft).toHaveBeenCalledTimes(1);
        const pending = writeQuickScheduleResume(session, 12, { source: "아직 저장되지 않음" }, true);
        await Promise.all([pending, clearQuickScheduleResume()]);
        expect(stored).toBeNull();
        expect(store.writeQuickDraft).toHaveBeenCalledTimes(1);
    });
});
