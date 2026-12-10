import React from "react";
import { Alert, Linking, Text, TextInput } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import { signUpMember } from "../src/api/member";
import { ApiResponseError } from "../src/api/response";
import { getSignupConsentPolicy } from "../src/api/legal";
import Login from "../app/auth/login";
import SignUp from "../app/auth/signup";
import { AuthFormDraftsProvider } from "../src/modules/auth/AuthFormDrafts";
import { ThemeProvider } from "../src/modules/theme/ThemeContext";
import { saveAuthTokens } from "../src/modules/auth/authStorage";
import { AuthInput } from "../src/modules/auth/components/AuthScreen";

const mockRouter = { replace: jest.fn() };
const mockSyncAuthentication = jest.fn(async () => true);
const mockToken = "a_test_invitation_token";
jest.mock("expo-router", () => ({
    useRouter: () => mockRouter, useLocalSearchParams: () => ({ shareToken: mockToken }),
}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true }));
jest.mock("react-native-safe-area-context", () => ({
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("../src/modules/auth/AuthContext", () => ({ useAuth: () => ({ syncAuthentication: mockSyncAuthentication }) }));
jest.mock("../src/modules/auth/authStorage", () => ({
    getRefreshToken: async () => null, saveAuthMember: async () => undefined, clearAuthTokens: async () => undefined,
    saveAuthTokens: jest.fn(async () => undefined),
}));
jest.mock("../src/modules/auth/socialLogin", () => ({}));
jest.mock("../src/modules/notification/pushRegistration", () => ({ registerPushAfterLogin: async () => undefined }));
jest.mock("../src/api/member", () => ({
    loginMember: async () => ({ id: 7, accessToken: "test", refreshToken: "test" }),
    signUpMember: jest.fn(async () => ({})),
}));
jest.mock("../src/api/legal", () => {
    const policy = {
        terms: { title: "서비스 이용약관", version: "v1" },
        privacyCollection: { title: "개인정보 수집·이용 동의", version: "v1" },
    };
    return { SIGNUP_CONSENT_POLICY_FALLBACK: policy, getSignupConsentPolicy: jest.fn(async () => policy) };
});

let renderer: ReactTestRenderer;
async function render(route: React.ReactNode) {
    await act(async () => {
        renderer = TestRenderer.create(
            <ThemeProvider><AuthFormDraftsProvider>{route}</AuthFormDraftsProvider></ThemeProvider>,
        );
    });
}
const press = async (accessibilityLabel: string) => {
    await act(async () => renderer.root.findByProps({ accessibilityLabel }).props.onPress());
};
const enter = async (label: string, value: string) => {
    await act(async () => renderer.root.findAllByType(TextInput)
        .find(node => node.props.accessibilityLabel === label)!.props.onChangeText(value));
};
beforeEach(() => { jest.clearAllMocks(); });
afterEach(async () => { await act(async () => renderer?.unmount()); jest.restoreAllMocks(); });

test("빈 가입 양식은 첫 오류만 표시하고 해당 입력란에 초점을 둔다", async () => {
    await render(<SignUp />);
    // React Native's Jest mock shares a single focus spy across input instances.
    const focus = renderer.root.findAllByType(AuthInput).map(field => {
        const focusField = jest.fn();
        field.props.inputRef.current.focus = focusField;
        return focusField;
    });
    const errors = () => renderer.root.findAllByType(AuthInput).map(field => field.props.errorMessage).filter(Boolean);
    await press("다음");
    expect(errors()).toEqual(["이름을 입력해 주세요."]);
    expect(focus[0]).toHaveBeenCalledTimes(1);
    expect(focus[1]).not.toHaveBeenCalled();
    await enter("이름", "하늘");
    await press("다음");
    expect(errors()).toEqual(["이메일을 입력해 주세요."]);
    expect(focus[1]).toHaveBeenCalledTimes(1);
});

test("인증 성공 후 기기 저장이 실패하면 비밀번호 변경을 요구하지 않는다", async () => {
    jest.mocked(saveAuthTokens).mockRejectedValueOnce(new Error("Keychain failure"));
    await render(<Login />);
    await enter("이메일", "test@example.com");
    await enter("비밀번호", "Example!1");
    await press("로그인");
    expect(renderer.root.findAllByType(Text).map(el => el.props.children))
        .toContain("이 기기에 로그인 상태를 저장하지 못했어요. 다시 로그인해 주세요.");
    expect(mockRouter.replace).not.toHaveBeenCalled();
});

test.each(["로그인", "회원가입"])("%s 후 초대 미리보기로만 돌아간다", async action => {
    const signup = action === "회원가입";
    await render(signup ? <SignUp /> : <Login />);
    if (signup) await enter("이름", "하늘");
    await enter("이메일", "test@example.com");
    await enter("비밀번호", "Example!1");
    if (signup) {
        await enter("비밀번호 확인", "Example!1");
        await press("다음");
        await press("필수 항목 모두 동의");
        await press("동의하고 가입하기");
    } else {
        await press("로그인");
    }
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/share/[token]", params: { token: mockToken } });
});

test("비밀번호 문의 방법을 열면 비밀번호를 보내지 않도록 안내하고 메일 앱을 연다", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await render(<Login />);
    await press("비밀번호 문의 방법");
    const help = renderer.root.findAllByType(Text).map(el => el.props.children);
    expect(help).toContain("간편 가입자는 가입할 때 쓴 서비스로 로그인해 주세요.");
    expect(help).toContain("가입한 이메일 주소로 문의해 주세요. 비밀번호는 보내지 마세요.");
    await press("support@nolate.jinuk.dev로 문의 메일 쓰기");
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/^mailto:support@nolate[.]jinuk[.]dev[?]subject=/));
});

test("가입 요청 중 약관이 바뀌면 입력 화면으로 돌아가지 않고 약관을 갱신한다", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    jest.mocked(signUpMember).mockRejectedValueOnce(new ApiResponseError("", { errorCode: "M006" }));
    await render(<SignUp />);
    await enter("이름", "하늘");
    await enter("이메일", "test@example.com");
    await enter("비밀번호", "Example!1");
    await enter("비밀번호 확인", "Example!1");
    await press("다음");
    await press("필수 항목 모두 동의");
    await press("동의하고 가입하기");
    expect(alert).toHaveBeenCalledWith("약관이 바뀌었어요", "최신 약관을 확인하고 다시 동의해 주세요.");
    expect(getSignupConsentPolicy).toHaveBeenCalledTimes(2);
    expect(renderer.root.findByProps({ accessibilityLabel: "동의하고 가입하기" }).props.disabled).toBe(true);
});
