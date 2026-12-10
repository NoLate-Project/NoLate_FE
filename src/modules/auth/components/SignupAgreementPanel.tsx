import { typography } from "../../theme/typography";
import BrandedLoader from "../../../ui/BrandedLoader";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

import {
    getSignupConsentPolicy,
    SIGNUP_CONSENT_POLICY_FALLBACK,
    type LegalDocument,
    type SignupConsentPolicy,
} from "../../../api/legal";
import type { SignupConsentsPayload } from "../../../api/member";
import { runAfterScreenTransition } from "../../performance/runAfterScreenTransition";
import { useTheme } from "../../theme/ThemeContext";
import { AuthPrimaryButton } from "./AuthScreen";
import {
    buildSignupConsentsPayload,
    EMPTY_SIGNUP_CONSENT_SELECTION,
    hasAllRequiredSignupConsents,
    type SignupConsentSelection,
} from "../signupConsent";

type SignupAgreementPanelProps = {
    submitting: boolean;
    rejectedPolicy?: SignupConsentsPayload;
    onConfirm: (consents: SignupConsentsPayload) => void | Promise<void>;
    onOpenTerms: () => void;
    onOpenPrivacyCollection: () => void;
    onOpenPrivacyPolicy: () => void;
};

export default function SignupAgreementPanel({
    submitting,
    rejectedPolicy,
    onConfirm,
    onOpenTerms,
    onOpenPrivacyCollection,
    onOpenPrivacyPolicy,
}: SignupAgreementPanelProps) {
    const { colors, mode } = useTheme();
    const isFocused = useIsFocused();
    const styles = createStyles(colors, mode);
    const termsLink = useRef<View>(null);
    const collectionLink = useRef<View>(null);
    const privacyLink = useRef<View>(null);
    const returnFocus = useRef<React.RefObject<View | null> | null>(null);
    const [policy, setPolicy] = useState<SignupConsentPolicy>(SIGNUP_CONSENT_POLICY_FALLBACK);
    const [selection, setSelection] = useState<SignupConsentSelection>(EMPTY_SIGNUP_CONSENT_SELECTION);
    const [policyLoading, setPolicyLoading] = useState(true);
    const [usingFallbackPolicy, setUsingFallbackPolicy] = useState(false);
    const policyRequest = useRef(0);
    const policyVersionRef = useRef<SignupConsentPolicy>(SIGNUP_CONSENT_POLICY_FALLBACK);
    const rejectedVersion = rejectedPolicy?.termsVersion === policy.terms.version &&
        rejectedPolicy.privacyCollectionVersion === policy.privacyCollection.version;
    const consentDisabled = submitting || policyLoading || rejectedVersion || (!!rejectedPolicy && usingFallbackPolicy);
    const allAccepted = hasAllRequiredSignupConsents(selection);
    const selectedCount = Number(selection.terms) + Number(selection.privacyCollection);

    useEffect(() => {
        if (!isFocused || !returnFocus.current) return;
        const link = returnFocus.current;
        const task = runAfterScreenTransition(() => {
            returnFocus.current = null;
            if (link.current) AccessibilityInfo.sendAccessibilityEvent?.(link.current, "focus");
        });
        return task.cancel;
    }, [isFocused]);

    const loadPolicy = useCallback(async () => {
        const request = ++policyRequest.current;
        setPolicyLoading(true);
        if (rejectedPolicy) setSelection(EMPTY_SIGNUP_CONSENT_SELECTION);
        try {
            const latestPolicy = await getSignupConsentPolicy();
            if (request !== policyRequest.current) return;
            if (rejectedPolicy?.termsVersion === latestPolicy.terms.version &&
                rejectedPolicy.privacyCollectionVersion === latestPolicy.privacyCollection.version) {
                setUsingFallbackPolicy(true);
                return;
            }
            if (!isSamePolicyVersion(policyVersionRef.current, latestPolicy)) {
                setSelection(EMPTY_SIGNUP_CONSENT_SELECTION);
            }
            policyVersionRef.current = latestPolicy;
            setPolicy(latestPolicy);
            setUsingFallbackPolicy(false);
        } catch {
            // 가입 요청은 동일한 버전을 서버에서 다시 검증한다. 번들 문서를 표시하되,
            // 최신 약관이 바뀐 경우를 위해 명시적인 재시도 수단도 함께 제공한다.
            if (request === policyRequest.current) setUsingFallbackPolicy(true);
        } finally {
            if (request === policyRequest.current) setPolicyLoading(false);
        }
    }, [rejectedPolicy]);

    useEffect(() => {
        loadPolicy().catch(() => undefined);

        return () => {
            policyRequest.current += 1;
        };
    }, [loadPolicy]);

    const toggleAll = () => {
        const next = !allAccepted;
        setSelection({ terms: next, privacyCollection: next });
    };

    const toggle = (key: keyof SignupConsentSelection) => {
        setSelection((current) => ({ ...current, [key]: !current[key] }));
    };

    return (
        <View style={styles.root}>
            <View
                style={[styles.agreementList, { borderColor: colors.border }]}
            >
                <ConsentToggleRow
                    checked={allAccepted || (selectedCount > 0 ? "mixed" : false)}
                    title="필수 항목 모두 동의"
                    subtitle={`필수 항목 ${selectedCount}/2개 선택`}
                    onToggle={toggleAll}
                    disabled={consentDisabled}
                    emphasized
                />
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <ConsentDocumentRow
                    checked={selection.terms}
                    document={policy.terms}
                    onToggle={() => toggle("terms")}
                    openRef={termsLink}
                    onOpen={() => { returnFocus.current = termsLink; onOpenTerms(); }}
                    disabled={consentDisabled}
                />
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <ConsentDocumentRow
                    checked={selection.privacyCollection}
                    document={policy.privacyCollection}
                    onToggle={() => toggle("privacyCollection")}
                    openRef={collectionLink}
                    onOpen={() => { returnFocus.current = collectionLink; onOpenPrivacyCollection(); }}
                    disabled={consentDisabled}
                />
            </View>

            {policyLoading ? (
                <View style={styles.policyStatus} accessibilityLiveRegion="polite">
                    <BrandedLoader size="inline" accessibilityLabel="최신 약관 확인 중" />
                    <Text style={[styles.policyStatusText, { color: colors.textSecondary }]}>최신 약관 확인 중</Text>
                </View>
            ) : usingFallbackPolicy ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="최신 가입 약관 다시 확인"
                    accessibilityState={{ disabled: submitting }}
                    disabled={submitting}
                    onPress={loadPolicy}
                    style={({ pressed }) => [styles.policyStatus, { opacity: submitting ? 0.45 : pressed ? 0.55 : 1 }]}
                >
                    <Ionicons name="refresh-outline" size={15} color={colors.textSecondary} />
                    <Text
                        style={[styles.policyStatusText, { color: colors.textSecondary }]}
                    >
                        {rejectedPolicy ? "최신 약관을 불러오지 못했어요. 다시 시도" : "앱에 포함된 약관 표시 중 · 다시 확인"}
                    </Text>
                </Pressable>
            ) : null}

            <Pressable
                ref={privacyLink}
                accessibilityRole="link"
                accessibilityLabel="개인정보처리방침"
                accessibilityState={{ disabled: submitting }}
                disabled={submitting}
                onPress={() => { returnFocus.current = privacyLink; onOpenPrivacyPolicy(); }}
                style={({ pressed }) => [styles.policyLink, { opacity: submitting ? 0.45 : pressed ? 0.55 : 1 }]}
            >
                <Text style={[styles.policyLinkText, { color: colors.textSecondary }]}>개인정보처리방침</Text>
                <Ionicons name="chevron-forward-outline" size={14} color={colors.textSecondary} />
            </Pressable>

            <AuthPrimaryButton
                disabled={!allAccepted || consentDisabled}
                loading={submitting}
                onPress={() => onConfirm(buildSignupConsentsPayload(policy, selection))}
                label={submitting ? "가입 처리 중" : "동의하고 가입하기"}
            />
        </View>
    );
}

function isSamePolicyVersion(current: SignupConsentPolicy, next: SignupConsentPolicy): boolean {
    return current.terms.version === next.terms.version &&
        current.privacyCollection.version === next.privacyCollection.version;
}

type ConsentToggleRowProps = {
    checked: boolean | "mixed";
    title: string;
    subtitle?: string;
    onToggle: () => void;
    disabled?: boolean;
    emphasized?: boolean;
};

function ConsentToggleRow({
    checked,
    title,
    subtitle,
    onToggle,
    disabled = false,
    emphasized = false,
}: ConsentToggleRowProps) {
    const { colors, mode } = useTheme();
    const styles = createStyles(colors, mode);

    return (
        <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked, disabled }}
            accessibilityLabel={title}
            disabled={disabled}
            onPress={onToggle}
            style={({ pressed }) => [
                styles.toggleRow,
                emphasized && styles.toggleRowEmphasized,
                { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 },
            ]}
        >
            <ConsentCheckbox checked={checked} />
            <View style={styles.copy}>
                <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
                {subtitle ? (
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
                ) : null}
            </View>
        </Pressable>
    );
}

type ConsentDocumentRowProps = {
    checked: boolean;
    document: LegalDocument;
    onToggle: () => void;
    onOpen: () => void;
    openRef: React.Ref<View>;
    disabled?: boolean;
};

function ConsentDocumentRow({ checked, document, onToggle, onOpen, openRef, disabled = false }: ConsentDocumentRowProps) {
    const { colors, mode } = useTheme();
    const styles = createStyles(colors, mode);

    return (
        <View style={styles.documentRow}>
            <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled }}
                accessibilityLabel={`${document.title} 필수 동의`}
                disabled={disabled}
                onPress={onToggle}
                style={({ pressed }) => [styles.documentToggle, { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 }]}
            >
                <ConsentCheckbox checked={checked} />
                <View style={styles.copy}>
                    <View style={styles.documentTitleRow}>
                        <Text style={[styles.required, { color: colors.textSecondary }]}>필수</Text>
                        <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={2}>
                            {document.title}
                        </Text>
                    </View>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={2}>
                        {document.summary}
                    </Text>
                </View>
            </Pressable>
            <Pressable
                ref={openRef}
                accessibilityRole="link"
                accessibilityLabel={`${document.title} 자세히 보기`}
                accessibilityState={{ disabled }}
                disabled={disabled}
                onPress={onOpen}
                hitSlop={6}
                style={({ pressed }) => [styles.openButton, { opacity: disabled ? 0.45 : pressed ? 0.5 : 1 }]}
            >
                <Ionicons name="chevron-forward-outline" size={18} color={colors.textSecondary} />
            </Pressable>
        </View>
    );
}

function ConsentCheckbox({ checked }: { checked: boolean | "mixed" }) {
    const { colors, mode } = useTheme();
    const styles = createStyles(colors, mode);

    return (
        <View
            style={[
                styles.checkbox,
                checked ? styles.checkboxChecked : styles.checkboxUnchecked,
            ]}
        >
            {checked ? (
                <Animated.View
                    key={String(checked)}
                    entering={FadeIn.duration(150).reduceMotion(ReduceMotion.System)}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <Ionicons name={checked === "mixed" ? "remove-outline" : "checkmark-outline"} size={15} color="#FFFFFF" />
                </Animated.View>
            ) : null}
        </View>
    );
}

function createStyles(colors: ReturnType<typeof useTheme>["colors"], mode: "dark" | "light") {
    return StyleSheet.create({
        root: {
            gap: 12,
        },
        agreementList: {
            borderWidth: 1,
            borderRadius: 15,
            overflow: "hidden",
            backgroundColor: colors.surface,
        },
        toggleRow: {
            minHeight: 62,
            paddingHorizontal: 14,
            paddingVertical: 11,
            flexDirection: "row",
            alignItems: "center",
            gap: 11,
        },
        toggleRowEmphasized: {
            minHeight: 68,
            backgroundColor: colors.surface2,
        },
        documentRow: {
            minHeight: 74,
            flexDirection: "row",
            alignItems: "stretch",
        },
        documentToggle: {
            flex: 1,
            minWidth: 0,
            paddingLeft: 14,
            paddingVertical: 11,
            flexDirection: "row",
            alignItems: "center",
            gap: 11,
        },
        openButton: {
            width: 44,
            alignItems: "center",
            justifyContent: "center",
        },
        checkbox: {
            width: 24,
            height: 24,
            borderRadius: 12,
            borderWidth: 1.5,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
        },
        checkboxChecked: {
            borderColor: mode === "dark" ? "#3978D8" : "#205CC4",
            backgroundColor: mode === "dark" ? "#3978D8" : "#205CC4",
        },
        checkboxUnchecked: {
            borderColor: colors.border,
            backgroundColor: "transparent",
        },
        copy: {
            flex: 1,
            minWidth: 0,
            gap: 3,
        },
        documentTitleRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            minWidth: 0,
        },
        required: {
            fontSize: 11,
            lineHeight: 16,
            fontWeight: "600",
        },
        title: {
            ...typography.control,
            flexShrink: 1,
        },
        subtitle: {
            fontSize: 11,
            lineHeight: 16,
            fontWeight: "700",
        },
        divider: {
            height: StyleSheet.hairlineWidth,
        },
        policyLink: {
            minHeight: 44,
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: 2,
        },
        policyLinkText: {
            ...typography.smallControl,
            textDecorationLine: "underline",
        },
        policyStatus: {
            minHeight: 34,
            alignSelf: "center",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
        },
        policyStatusText: {
            fontSize: 11,
            lineHeight: 16,
            fontWeight: "600",
        },
    });
}
