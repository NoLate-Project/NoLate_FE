import { StyleSheet } from "react-native";
import { createQuickScheduleModalStyles } from "../src/modules/schedule/components/form/QuickScheduleModal.styles";
import add from "../src/modules/schedule/components/form/ScheduleAddModal.styles";
import edit from "../src/modules/schedule/screens/ScheduleEditScreen.styles";
import { actions, actionFill, buttonStyles } from "../src/modules/theme/actions";
import { typography } from "../src/modules/theme/typography";
import notifications from "../src/routeSupport/notifications.styles";
import profile from "../src/routeSupport/profile.styles";
import calendars from "../src/routeSupport/schedule/calendars.styles";
import categories from "../src/routeSupport/schedule/categories.styles";
import places from "../src/routeSupport/settings/places.styles";
import inbox from "../src/routeSupport/share/inbox.styles";

const quick = createQuickScheduleModalStyles({ BLUE: "#185ACC", EXPANDED_CARD_RADIUS: 26 });

describe("화면을 전환해도 같은 정보의 글자 위계를 유지한다", () => {
    it("일정의 메모를 읽고 수정하고 접을 때 같은 본문을 쓴다", () => {
        for (const style of [edit.notesInput, add.memoTextInput, add.memoCollapsedText, quick.previewMemoValue, quick.editInputMemo]) {
            expect(StyleSheet.flatten(style)).toMatchObject(typography.body);
        }
        for (const style of [edit.label, add.label, quick.previewMemoLabel]) {
            expect(StyleSheet.flatten(style)).toMatchObject(typography.label);
        }
    });

    it("주요 탭과 일정 화면의 상단 제목을 통일한다", () => {
        for (const style of [notifications.headerTitle, profile.headerTitle, places.headerTitle, inbox.headerTitle,
            calendars.headerTitle, categories.headerTitle, edit.navigationTitle, add.headerTitle, quick.title]) {
            expect(StyleSheet.flatten(style)).toMatchObject(typography.navigation);
        }
    });
});

function contrast(foreground: string, background: string) {
    const luminance = (hex: string) => {
        const [r, g, b] = [1, 3, 5].map(offset => {
            const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const a = luminance(foreground);
    const b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("같은 역할의 버튼은 화면과 테마에 관계없이 같은 위계를 유지한다", () => {
    it("주요 화면의 뒤로 가기는 44pt 크기의 같은 터치 영역을 제공한다", () => {
        for (const style of [notifications.headerIconButton, calendars.iconButton, categories.headerButton,
            inbox.headerButton, places.headerButton]) {
            expect(StyleSheet.flatten(style)).toMatchObject({ width: 44, height: 44, borderRadius: 22 });
        }
    });

    it("주요 버튼과 짧은 행 버튼은 글자가 커질 때 높이를 늘릴 수 있다", () => {
        for (const style of [profile.saveButton, add.saveBtn, places.primaryButton, places.editorSaveButton,
            inbox.applyButton, quick.primaryButton, quick.submitButton, quick.photoEmptyAction]) {
            expect(StyleSheet.flatten(style)).toMatchObject(buttonStyles.primary);
            expect(StyleSheet.flatten(style)).not.toHaveProperty("height");
        }
        for (const style of [calendars.shareButton, categories.editSaveButton]) {
            expect(StyleSheet.flatten(style)).toMatchObject(buttonStyles.compact);
        }
        for (const style of [profile.saveButtonText, places.primaryButtonText, places.editorSaveText,
            quick.primaryButtonText, quick.submitText, quick.photoEmptyActionText, inbox.applyButtonText, add.saveBtnText]) {
            expect(StyleSheet.flatten(style)).toMatchObject(typography.action);
        }
    });

    it.each(["light", "dark"] as const)("%s 테마에서 누름과 비활성 상태를 구별하고 글자 대비를 유지한다", mode => {
        const palette = actions[mode];
        const normal = actionFill(false, false, mode).backgroundColor;
        const pressed = actionFill(true, false, mode).backgroundColor;
        expect(pressed).not.toBe(normal);
        expect(actionFill(true, true, mode)).toEqual({ backgroundColor: palette.disabled });
        for (const fill of [normal, pressed]) {
            expect(contrast(actions.onPrimary, fill)).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(palette.onDisabled, palette.disabled)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(palette.accent, palette.selected)).toBeGreaterThanOrEqual(4.5);
    });
});
