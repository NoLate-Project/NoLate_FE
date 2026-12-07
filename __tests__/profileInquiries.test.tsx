import React from "react";
import { Text, TextInput } from "react-native";
import TestRenderer, { act, type ReactTestRenderer } from "react-test-renderer";
import ProfileInquiries from "../src/modules/profile/ProfileInquiries";
import { getMyInquiries, submitInquiry } from "../src/api/inquiries";

jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("../src/api/inquiries", () => ({ getMyInquiries: jest.fn(), submitInquiry: jest.fn() }));
jest.mock("../src/ui/NoLateLoadingMark", () => "NoLateLoadingMark");
jest.mock("../src/modules/theme/ThemeContext", () => ({
    useTheme: () => ({ mode: "light", colors: { textPrimary: "#000", textSecondary: "#455269", background: "#fff" } }),
}));

const item = { id: 1, body: "알림 문의", submittedAt: "2026-12-07T05:00:00Z", answer: null, answeredAt: null };
let renderer: ReactTestRenderer;
const buttons = () => renderer.root.findAll(el => el.props.accessibilityRole === "button" && typeof el.props.onPress === "function");
const input = () => renderer.root.findByType(TextInput);
const content = () => renderer.root.findAllByType(Text).map(el => el.props.children);

beforeEach(async () => {
    jest.clearAllMocks();
    jest.mocked(getMyInquiries).mockResolvedValue([]);
    await act(async () => { renderer = TestRenderer.create(<ProfileInquiries />); });
});
afterEach(async () => { await act(async () => renderer.unmount()); });

test("펼칠 때 조회하고 공백·중복 전송을 막은 뒤 답변을 새로고침한다", async () => {
    expect(getMyInquiries).not.toHaveBeenCalled();
    await act(async () => buttons()[0].props.onPress());
    expect(content()).toContain("아직 접수한 문의가 없어요.");
    await act(async () => input().props.onChangeText("   "));
    expect(buttons()[1].props.disabled).toBe(true);
    await act(async () => input().props.onChangeText(" 알림 문의 "));
    jest.mocked(submitInquiry).mockResolvedValue(item);
    await act(async () => { buttons()[1].props.onPress(); buttons()[1].props.onPress(); });
    expect(submitInquiry).toHaveBeenCalledTimes(1);
    expect(submitInquiry).toHaveBeenCalledWith("알림 문의");
    expect(input().props.value).toBe("");
    expect(content()).toContain(item.body);
    jest.mocked(getMyInquiries).mockResolvedValue([{ ...item, answer: "답변입니다." }]);
    await act(async () => buttons()[2].props.onPress());
    expect(content()).toContain("답변입니다.");
});

test("접수 결과가 불확실하면 입력 내용을 보존한다", async () => {
    await act(async () => buttons()[0].props.onPress());
    await act(async () => input().props.onChangeText(item.body));
    jest.mocked(submitInquiry).mockRejectedValue(new Error("offline"));
    await act(async () => buttons()[1].props.onPress());
    expect(input().props.value).toBe(item.body);
    expect(content()).toContainEqual(expect.stringContaining("접수 여부를 확인하지 못했어요"));
});
