import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { IntercityService } from '../../api/intercityTimetable';
import type { TransitLegDetail } from '../../modules/map/tmapApiCore';
import { formatIntercityServiceDetails, selectTrainPreviewServices, serviceTimeRange, trainStationLabel } from '../../modules/schedule/intercityTimetableModel';
import type { TrainTimetableQuery } from '../../modules/schedule/trainTimetableStations';
import type { RouteSelectController } from './useRouteSelectController';

type Props = {
    leg: TransitLegDetail;
    date: string;
    earliestDeparture: number;
    deadline?: number;
    ktxOnly: boolean;
    colors: RouteSelectController['routeUi'];
    showIcon?: boolean;
    buttonRef?: React.Ref<React.ElementRef<typeof Pressable>>;
    load: (leg: TransitLegDetail, date: string) => Promise<TrainTimetableQuery | undefined>;
    onOpen: (query?: TrainTimetableQuery, service?: IntercityService) => void;
};

export default function RouteTrainTimetablePreview({
    leg, date, earliestDeparture, deadline, ktxOnly, colors, showIcon, buttonRef, load, onOpen,
}: Props) {
    const [result, setResult] = useState<{ leg: TransitLegDetail; date: string; query?: TrainTimetableQuery }>();
    useEffect(() => {
        let current = true;
        void load(leg, date).then(query => {
            if (current) setResult({ leg, date, query });
        });
        return () => { current = false; };
    }, [date, leg, load]);

    const currentResult = result?.leg === leg && result.date === date ? result : undefined;
    const query = currentResult?.query;
    const service = selectTrainPreviewServices(query?.services?.items ?? [], Math.max(Date.now(), earliestDeparture), deadline, ktxOnly);
    const stationPair = [
        query?.stations.departure?.stop.name ?? leg.startName,
        query?.stations.arrival?.stop.name ?? leg.endName,
    ].flatMap(name => name ? [trainStationLabel(name)] : []).join(' → ');
    const times = service ? serviceTimeRange(service) : undefined;
    const details = service && [times, service.fare != null ? `${service.fare.toLocaleString()}원` : undefined].filter(Boolean).join(' · ');
    const actionLabel = service ? '예매' : '시간표';
    const status = !currentResult ? '시간표 조회 중' : query?.services?.status === 'NO_SERVICES' ||
        query?.services?.status === 'AVAILABLE' ? '조회한 시간대에 열차 없음' : '시간표 확인 필요';

    return (
        <View testID="route-train-timetable-preview" style={[styles.row, showIcon && [styles.compactRow, { borderTopColor: colors.border }]]}>
            {showIcon && <Ionicons accessible={false} name="train-outline" size={20} color={colors.accentBlue} />}
            <View style={styles.text}>
                <Text style={[styles.station, { color: colors.textPrimary }]}>{stationPair}</Text>
                <Text style={[styles.detail, { color: colors.textSecondary }]}>{details ?? status}</Text>
                {service && <Text style={[styles.detail, { color: colors.textSecondary }]}>{formatIntercityServiceDetails(service)}</Text>}
            </View>
            <Pressable
                ref={buttonRef}
                testID={service ? `route-train-book-${service.trainNumber ?? service.id}` : 'route-train-lookup'}
                accessibilityRole="button"
                accessibilityLabel={[stationPair, times, service && formatIntercityServiceDetails(service), service ? '예매 조회' : '시간표 조회'].filter(Boolean).join(', ')}
                onPress={() => onOpen(query, service)}
                style={({ pressed }) => [styles.control, { opacity: pressed ? 0.6 : 1 }]}
            >
                <Text style={[styles.action, { color: colors.accentBlue, backgroundColor: colors.selectedModeBg }]}>{actionLabel}</Text>
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', flex: 1, alignItems: 'center', gap: 8, minHeight: 52 },
    compactRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 8 },
    text: { flex: 1, minWidth: 0, gap: 2 },
    station: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
    detail: { fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
    control: { minWidth: 52, minHeight: 44, justifyContent: 'center', alignItems: 'flex-end' },
    action: { fontSize: 13, fontWeight: '700', lineHeight: 18, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
});
