import { buttonStyles } from "../../../../theme/actions";
import { typography } from "../../../../theme/typography";
import { StyleSheet } from "react-native";

/** actions 영역의 정적 스타일을 생성합니다. */
export function createActionsStyles() {
    return StyleSheet.create({
        editButtons: { flexDirection: "row", gap: 8 },
        savedSummary: {
            alignSelf: "stretch",
            borderRadius: 18,
            borderWidth: 1,
            paddingHorizontal: 16,
            paddingVertical: 14,
            gap: 5,
            marginVertical: 4,
        },
        savedTitle: typography.listTitle,
        savedMeta: typography.caption,
        submitButton: { ...buttonStyles.primary, flexDirection: "row", gap: 8 },
        submitText: buttonStyles.primaryText,
        submitButtonLarge: { flexShrink: 0, paddingHorizontal: 8, paddingVertical: 8 },
    });
}
