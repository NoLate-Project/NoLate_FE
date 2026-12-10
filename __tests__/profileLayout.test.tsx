import React from "react";
import { Text, TextInput } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import ProfileAccountSheet from "../src/routeSupport/ProfileAccountSheet";
import { usesAccountPassword } from "../src/routeSupport/profilePresentation";
import { ProfileScreen } from "../app/profile";

const mockUseProfileScreen = jest.fn();
const mockTheme = { colors: { textPrimary: "#000", textSecondary: "#555", surface2: "#eee" },
    mode: "light", preference: "system", setPreference: jest.fn() };
jest.mock("../src/routeSupport/useProfileScreen", () => ({ useProfileScreen: () => mockUseProfileScreen() }));
jest.mock("../src/modules/theme/ThemeContext", () => ({ useTheme: () => mockTheme }));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("../src/modules/performance/useScreenFirstPaintPerformance", () => ({}));
jest.mock("../src/modules/performance/ScreenFirstPaintShell", () => "ScreenFirstPaintShell");
jest.mock("../src/modules/advertising/ScheduleBannerAd", () => ({ ScheduleBannerAd: () => null }));
jest.mock("../src/modules/profile/ProfileInquiries", () => "ProfileInquiries");
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 16 }) }));
jest.mock("../src/modules/performance/useSystemReduceMotion", () => ({ useSystemReduceMotion: () => true }));
jest.mock("../src/ui/BrandedLoader", () => ({ BrandedLoadingState: () => null }));

const defaults = {
    ...mockTheme, insets: { top: 0, bottom: 0 }, profile: { memberId: 7 }, displayAccountName: "하늘",
    displayMemberId: 7, draftName: "", account: { loginType: "APPLE", email: "sky@example.test" },
    copyMemberId: jest.fn(), openProfileEditor: jest.fn(), openCalendarOnboarding: jest.fn(),
    openAccountAction: jest.fn(), openPlacesSettings: jest.fn(), loadProfile: jest.fn(),
};
let renderer: ReactTestRenderer;
async function render(overrides: Record<string, unknown> = {}) {
    const account = (overrides.account ?? defaults.account) as { loginType?: string };
    mockUseProfileScreen.mockReturnValue({
        ...defaults, passwords: { currentPassword: "", newPassword: "", confirmPassword: "" },
        usesPassword: usesAccountPassword(account.loginType), ...overrides,
    });
    await act(async () => { renderer = TestRenderer.create(<ProfileScreen />); });
}
const labels = () => renderer.root.findAllByType(Text).map(el => el.props.children);
const press = (accessibilityLabel: string) => act(() => {
    renderer.root.findByProps({ accessibilityLabel }).props.onPress();
});
beforeEach(() => { jest.clearAllMocks(); });
afterEach(async () => { await act(async () => renderer?.unmount()); });

test("계정 정보 다음에 앱 설정과 문의가 나오며 이름, ID와 장소를 바로 관리한다", async () => {
    await render();
    const values = labels();
    expect(values).toEqual(expect.arrayContaining(["하늘", "sky@example.test", "앱 설정", "문의와 안내"]));
    expect(values.indexOf("sky@example.test")).toBeLessThan(values.indexOf("앱 설정"));
    expect(values.indexOf("앱 설정")).toBeLessThan(values.indexOf("문의와 안내"));
    expect(values).not.toContain("도착 여유시간");
    expect(values).not.toContain("비밀번호 변경");
    press("표시 이름 수정");
    press("NoLate ID, #7, 복사");
    press("내 장소 관리");
    press("외부 캘린더에서 일정 가져오기");
    expect(defaults.openProfileEditor).toHaveBeenCalledTimes(1);
    expect(defaults.copyMemberId).toHaveBeenCalledTimes(1);
    expect(defaults.openPlacesSettings).toHaveBeenCalledTimes(1);
    expect(defaults.openCalendarOnboarding).toHaveBeenCalledTimes(1);
});

test("이메일이 이름과 같으면 한 번만 보이고 이메일 계정에서 비밀번호를 바꿀 수 있다", async () => {
    await render({ displayAccountName: "sky@example.test", account: { email: "sky@example.test", loginType: "COMMON" } });
    expect(labels().filter(v => v === "sky@example.test")).toHaveLength(1);
    press("비밀번호 변경");
    expect(defaults.openAccountAction).toHaveBeenCalledWith("password");
    press("화면 테마");
    press("다크");
    expect(mockTheme.setPreference).toHaveBeenCalledWith("dark");
    expect(labels()).not.toContain("다크");
});

test("연결 확인 실패 시 다시 불러오고 가져온 기록은 펼쳐서 확인한다", async () => {
    await render({ calendarConnectionError: true });
    press("캘린더 연결 다시 확인");
    expect(defaults.loadProfile).toHaveBeenCalledTimes(1);
    expect(defaults.openCalendarOnboarding).not.toHaveBeenCalled();
    mockUseProfileScreen.mockReturnValue({ ...defaults, calendarConnection: {
        providerLabel: "기기", importedCount: 3, calendarCount: 1, eventCandidateCount: 5, calendarNames: ["팀 작업"],
    } });
    await act(async () => renderer.update(<ProfileScreen />));
    expect(labels()).not.toContain("팀 작업");
    press("가져오기 기록");
    expect(labels()).toContain("팀 작업");
    press("일정 더 가져오기");
    expect(defaults.openCalendarOnboarding).toHaveBeenCalledTimes(1);
});


test.each(["KAKAO", "APPLE", "NAVER", "GOOGLE"])("%s 계정은 내부 이메일과 비밀번호 메뉴를 숨기고 탈퇴 시에도 비밀번호를 묻지 않는다", async loginType => {
    const email = loginType.toLowerCase() + "_7@social.local";
    await render({ account: { email, loginType }, accountAction: "withdraw", isNaverAccount: loginType === "NAVER" });
    expect(labels()).not.toContain(email);
    expect(labels()).not.toContain("비밀번호 변경");
    expect(labels()).toContain("탈퇴하기");
    expect(renderer.root.findByType(ProfileAccountSheet).findAllByType(TextInput)).toHaveLength(0);
});

test("이메일 가입 계정의 탈퇴 확인 화면에만 현재 비밀번호 입력란이 있다", async () => {
    await render({ account: { loginType: "COMMON" }, accountAction: "withdraw" });
    expect(labels()).toContain("현재 비밀번호");
    expect(renderer.root.findByType(ProfileAccountSheet).findAllByType(TextInput)).toHaveLength(1);
});

test("캘린더 소유자는 탈퇴를 반복하지 않고 시트를 닫은 뒤 캘린더 관리로 이동한다", async () => {
    const closeAccountAction = jest.fn();
    const openSharedCalendars = jest.fn();
    const confirmWithdrawal = jest.fn();
    await render({
        account: { loginType: "COMMON" }, accountAction: "withdraw",
        accountActionError: { manageCalendars: true, message: "소유한 공유 캘린더가 있어요." },
        closeAccountAction, openSharedCalendars, confirmWithdrawal,
    });
    expect(renderer.root.findByType(ProfileAccountSheet).findAllByType(TextInput)).toHaveLength(0);
    expect(labels()).not.toContain("확인하고 탈퇴하기");
    press("캘린더 관리");
    expect(closeAccountAction).toHaveBeenCalledTimes(1);
    expect(confirmWithdrawal).not.toHaveBeenCalled();
    expect(openSharedCalendars).not.toHaveBeenCalled();
    act(() => renderer.root.findByType(ProfileAccountSheet).props.onDismiss());
    expect(openSharedCalendars).toHaveBeenCalledTimes(1);
});
