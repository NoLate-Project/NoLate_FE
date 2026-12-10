import { typography } from "../modules/theme/typography";
import React from "react";
import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../modules/theme/ThemeContext";
import NoLateLoadingMark, { type NoLateLoadingMotion } from "./NoLateLoadingMark";

export type BrandedLoaderSize = "full" | "section" | "inline";
export type BrandedLoaderVariant = "schedule" | "calendar" | "route" | "share" | "auth" | "analysis";

const variants: Record<BrandedLoaderVariant, NoLateLoadingMotion> = {
    schedule: "sync", calendar: "sync", route: "route", share: "sync", auth: "sync", analysis: "analysis",
};
const markSizes = { full: 82, section: 34, inline: 20 };
const textGaps = { full: 24, section: 12, inline: 8 };

type BrandedLoaderProps = {
    accessibilityLabel: string;
    variant?: BrandedLoaderVariant;
    size?: BrandedLoaderSize;
    style?: StyleProp<ViewStyle>;
    tone?: "accent" | "inverse";
    startup?: boolean;
    animateMark?: boolean;
};

type BrandedLoadingStateProps = BrandedLoaderProps & {
    title?: string;
    caption?: string;
    fill?: boolean;
};

/** Keep the footprint stable while a request is pending. */
export default function BrandedLoader({
    accessibilityLabel,
    size = "full",
    variant,
    style,
    startup = false,
    animateMark,
}: BrandedLoaderProps) {
    const motion = variant ? variants[variant] : startup ? "launch" : "sync";
    return (
        <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={accessibilityLabel}
            pointerEvents="none"
            testID={`branded-loader-${size}`}
            style={[styles.frame, style]}
        >
            <NoLateLoadingMark size={markSizes[size]} startup={startup} motion={motion} animate={animateMark} />
        </View>
    );
}

/** A single accessible status groups the mark and any explanatory text. */
export function BrandedLoadingState({
    accessibilityLabel,
    size = "section",
    variant,
    title,
    caption,
    fill = false,
    style,
    tone,
    startup,
    animateMark,
}: BrandedLoadingStateProps) {
    const { colors } = useTheme();
    const centerStartupLogo = startup && Platform.OS === "ios" && fill && size === "full";

    return (
        <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={accessibilityLabel}
            accessibilityLiveRegion="polite"
            testID="branded-loading-state"
            style={[styles.state, fill && styles.stateFill, style]}
        >
            <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                testID="branded-loading-state-content"
                style={[styles.stateContent, { gap: textGaps[size] }, centerStartupLogo && styles.startupContent]}
            >
                <BrandedLoader accessibilityLabel={accessibilityLabel} size={size} tone={tone} startup={startup} variant={variant} animateMark={animateMark} />
                {title || caption ? (
                    <View style={[styles.stateCopy, centerStartupLogo && styles.startupCopy]}>
                        {title ? <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text> : null}
                        {caption ? <Text style={[styles.caption, { color: colors.textSecondary }]}>{caption}</Text> : null}
                    </View>
                ) : null}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    frame: { alignSelf: "center", alignItems: "center", justifyContent: "center" },
    state: { alignItems: "center", justifyContent: "center", paddingVertical: 14 },
    stateFill: { flex: 1, alignSelf: "stretch" },
    stateContent: { alignItems: "center", alignSelf: "stretch" },
    stateCopy: { alignItems: "center", gap: 4 },
    startupContent: { paddingHorizontal: 16 },
    startupCopy: { position: "absolute", top: "100%", marginTop: textGaps.full, left: 16, right: 16 },
    title: { ...typography.heading, textAlign: "center" },
    caption: { ...typography.label, maxWidth: 280, textAlign: "center" },
});
