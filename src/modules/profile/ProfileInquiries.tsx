import { Ionicons } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { getMyInquiries, submitInquiry, type Inquiry } from "../../api/inquiries";
import { ApiResponseError } from "../../api/response";
import NoLateLoadingMark from "../../ui/NoLateLoadingMark";
import { useTheme } from "../theme/ThemeContext";

export default function ProfileInquiries() {
    const { colors, mode } = useTheme();
    const [expanded, setExpanded] = useState(false);
    const [items, setItems] = useState<Inquiry[]>([]);
    const [draft, setDraft] = useState("");
    const [message, setMessage] = useState("");
    const [focused, setFocused] = useState(false);
    const [pending, setPending] = useState<"load" | "send" | null>(null);
    const busy = useRef(false);
    const ink = { color: colors.textPrimary };
    const muted = { color: mode === "dark" ? "#A1A1A6" : colors.textSecondary };
    const blue = mode === "dark" ? "#ADCFFF" : "#174DAB";
    const canSend = Boolean(draft.trim()) && !pending;

    async function update(action: "load" | "send") {
        if (busy.current || (action === "send" && !canSend)) return;
        busy.current = true;
        setPending(action);
        setMessage("");
        try {
            if (action === "load") {
                setItems(await getMyInquiries());
            } else {
                const item = await submitInquiry(draft.trim());
                setItems(current => [item, ...current].slice(0, 20));
                setDraft("");
                Keyboard.dismiss();
                setMessage("문의가 접수됐어요. 답변은 여기에서 확인할 수 있어요.");
            }
        } catch (error) {
            if (error instanceof ApiResponseError && error.status === 429) {
                setMessage("한 시간에 5건까지 문의할 수 있어요. 잠시 후 다시 시도해 주세요.");
            } else {
                setMessage(action === "load" ? "문의 내역을 불러오지 못했어요. 다시 조회해 주세요."
                    : "접수 여부를 확인하지 못했어요. 다시 보내기 전에 내역을 새로고침해 주세요.");
            }
        } finally {
            setPending(null);
            busy.current = false;
        }
    }

    return <View>
        <Pressable accessibilityRole="button" accessibilityLabel="문의하기 및 답변 확인"
            accessibilityState={{ expanded }} onPress={() => {
                setExpanded(!expanded);
                if (!expanded) void update("load");
            }}
            style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.65 : 1 }]}>
            <Text style={[styles.title, ink]}>문의하기 및 답변 확인</Text>
            <Ionicons accessible={false} name={expanded ? "chevron-up-outline" : "chevron-down-outline"}
                size={20} color={colors.textSecondary} />
        </Pressable>
        {expanded && <View style={styles.panel}>
            <Text style={[styles.hint, muted]}>비밀번호나 연락처 등 개인정보는 적지 마세요.</Text>
            <TextInput accessibilityLabel="문의 내용" placeholder="무엇을 도와드릴까요?" placeholderTextColor={muted.color}
                onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                value={draft} onChangeText={setDraft} multiline maxLength={2000} editable={pending !== "send"}
                style={[styles.input, ink, { borderColor: focused ? blue : muted.color }]} />
            <View style={styles.actions}>
                <Text style={[styles.hint, muted]}>{draft.length} / 2,000</Text>
                <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canSend, busy: pending === "send" }}
                    disabled={!canSend} onPress={() => void update("send")}
                    style={({ pressed }) => [styles.send, { backgroundColor: canSend ? blue : colors.surface2, opacity: pressed ? 0.7 : 1 }]}>
                    <Text style={[styles.title, { color: canSend ? colors.background : muted.color }]}>
                        {pending === "send" ? "접수 중…" : "문의 보내기"}
                    </Text>
                </Pressable>
            </View>
            {message ? <Text accessibilityRole="alert" style={[styles.body, ink]}>{message}</Text> : null}
            <View style={styles.actions}>
                <Text accessibilityRole="header" style={[styles.title, ink]}>최근 문의</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="문의 내역 새로고침" disabled={!!pending}
                    accessibilityState={{ busy: pending === "load", disabled: !!pending }} onPress={() => void update("load")}
                    style={({ pressed }) => [styles.refresh, { opacity: pressed ? 0.65 : 1 }]}>
                    {pending === "load" ? <NoLateLoadingMark size={32} /> : <Text style={[styles.hint, { color: blue }]}>새로고침</Text>}
                </Pressable>
            </View>
            {!pending && !items.length && !message && <Text style={[styles.body, muted]}>아직 접수한 문의가 없어요.</Text>}
            {items.map(item => <View key={item.id} style={[styles.item, { borderColor: colors.border }]}>
                <Text style={[styles.hint, muted]}>{new Date(item.submittedAt).toLocaleDateString("ko-KR")} · {item.answer ? "답변 완료" : "답변 대기"}</Text>
                <Text selectable style={[styles.body, ink]}>{item.body}</Text>
                {item.answer && <View style={[styles.answer, { backgroundColor: colors.surface2 }]}>
                    <Text style={[styles.title, ink]}>NoLate 답변</Text>
                    <Text selectable style={[styles.body, ink]}>{item.answer}</Text>
                </View>}
            </View>)}
        </View>}
    </View>;
}

const styles = StyleSheet.create({
    row: { flexDirection: "row", gap: 12, alignItems: "center", justifyContent: "space-between", minHeight: 52,
        paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
    title: { fontSize: 16, fontWeight: "500", flexShrink: 1 },
    panel: { gap: 12, paddingVertical: 16 },
    hint: { fontSize: 14, lineHeight: 20 },
    body: { fontSize: 16, lineHeight: 24 },
    input: { fontSize: 16, borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 112, maxHeight: 208, textAlignVertical: "top" },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" },
    send: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, justifyContent: "center" },
    refresh: { minWidth: 64, minHeight: 44, justifyContent: "center", alignItems: "center" },
    item: { gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 12 },
    answer: { gap: 8, padding: 16, borderRadius: 12 },
});
