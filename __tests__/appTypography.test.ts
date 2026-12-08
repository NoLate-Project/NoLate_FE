import { StyleSheet } from "react-native";
import { createQuickScheduleModalStyles } from "../src/modules/schedule/components/form/QuickScheduleModal.styles";
import add from "../src/modules/schedule/components/form/ScheduleAddModal.styles";
import edit from "../src/modules/schedule/screens/ScheduleEditScreen.styles";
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
