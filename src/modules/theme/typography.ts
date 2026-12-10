import type { TextStyle } from "react-native";

/** 화면이 바뀌어도 같은 정보는 같은 크기와 굵기로 읽힌다. 글자 확대는 시스템 설정을 따른다. */
export const typography = {
    pageTitle: { fontSize: 24, lineHeight: 32, fontWeight: "700" },
    sheetTitle: { fontSize: 20, lineHeight: 28, fontWeight: "700" },
    navigation: { fontSize: 16, lineHeight: 24, fontWeight: "700" },
    heading: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
    eventTitle: { fontSize: 16, lineHeight: 25, fontWeight: "700" },
    listTitle: { fontSize: 15, lineHeight: 21, fontWeight: "700" },
    value: { fontSize: 15, lineHeight: 22, fontWeight: "600" },
    body: { fontSize: 15, lineHeight: 22, fontWeight: "500" },
    label: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
    control: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
    caption: { fontSize: 13, lineHeight: 18, fontWeight: "500" },
    smallControl: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
    action: { fontSize: 15, lineHeight: 21, fontWeight: "700" },
} as const satisfies Record<string, TextStyle>;
