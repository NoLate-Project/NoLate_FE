import { actions } from "../../../theme/actions";
import { StyleSheet } from "react-native";
import { useTheme } from "../../../theme/ThemeContext";

/** 한 묶음에만 배경을 두고 내부 입력 행은 같은 바탕을 공유한다. */
export function useScheduleFormGroup() {
    const { colors, mode } = useTheme();
    const dark = mode === "dark";
    return {
        page: { backgroundColor: dark ? colors.background : "#F2F2F7" },
        group: {
            backgroundColor: colors.surface,
            borderRadius: 14,
            paddingHorizontal: 16,
            marginBottom: 16,
        },
        divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.inputBorder },
        muted: colors.textSecondary,
        accent: actions[mode].accent,
    };
}
