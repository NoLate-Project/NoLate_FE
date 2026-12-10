import React from "react";
import { StatusBar, Text, View } from "react-native";

import ProfileRouteAccessibilityRoot from "../modules/profile/ProfileRouteAccessibilityRoot";
import { useTheme } from "../modules/theme/ThemeContext";
import { BrandedLoadingState } from "../ui/BrandedLoader";
import styles from "./profile.styles";

/** 연결된 캘린더의 수치와 레이블을 간결한 통계 항목으로 표시합니다. */
export function CalendarConnectionStat({ label, value }: { label: string; value: string }) {
    const { colors } = useTheme();

    return (
        <View style={styles.calendarStatItem}>
            <Text style={[styles.calendarStatValue, { color: colors.textPrimary }]}>{value}</Text>
            <Text style={[styles.calendarStatLabel, { color: colors.textSecondary }]}>{label}</Text>
        </View>
    );
}

/** 프로필 데이터가 준비될 때까지 화면 전체를 일관된 브랜드 로딩 상태로 표시합니다. */
export function ProfileLoadingView({ colors, dark }: { colors: ReturnType<typeof useTheme>["colors"]; dark: boolean }) {
    return (
        <ProfileRouteAccessibilityRoot style={[styles.root, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
            <BrandedLoadingState fill size="full" variant="auth" accessibilityLabel="프로필을 불러오는 중"
                title="프로필을 불러오는 중" />
        </ProfileRouteAccessibilityRoot>
    );
}
