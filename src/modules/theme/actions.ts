import { typography } from "./typography";

/** 채운 버튼에는 흰 글자를 쓰고, 바탕 위에 놓이는 글자와 아이콘은 테마별 강조색을 쓴다. */
export const actions = {
    primary: "#205DD1",
    pressed: "#194BAA",
    onPrimary: "#FFFFFF",
    light: {
        accent: "#205DD1",
        selected: "#EAF1FF",
        disabled: "#E4E9F1",
        onDisabled: "#505F76",
    },
    dark: {
        accent: "#A5C9FF",
        selected: "#263958",
        disabled: "#303B4D",
        onDisabled: "#BCCAE0",
    },
} as const;

export const buttonStyles = {
    headerIcon: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
    primary: {
        minHeight: 52,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: actions.primary,
    },
    primaryText: { ...typography.action, color: actions.onPrimary, textAlign: "center" },
    compact: {
        minHeight: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: actions.primary,
    },
    compactText: { ...typography.control, color: actions.onPrimary },
} as const;

export function actionFill(pressed: boolean, disabled = false, mode: "light" | "dark" = "light") {
    return { backgroundColor: disabled ? actions[mode].disabled : pressed ? actions.pressed : actions.primary };
}
