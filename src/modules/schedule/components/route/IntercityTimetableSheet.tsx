import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getIntercityCities, getIntercityServices, getIntercityStops, type IntercityCity, type IntercityKind, type IntercityStop, type TimetablePage } from "../../../../api/intercityTimetable";
import { ticketRideService, type ImportedTrainTicket, type IntercityRideService } from '../../importedTicket';
import type { IntercitySelection } from "../../intercityJourney";
import { formatIntercityServiceDetails, isIntercityBufferMinutes, isKtxService, isServiceDate, koreaServiceDate, matchesTrainBookingGrade, nameIntercityServiceStations, serviceTime, serviceTimeRange, timetableStatusMessage, trainBookingGrades, trainStationLabel, type TrainBookingGrade } from "../../intercityTimetableModel";
import { formatRouteDuration } from "../../routeInfo";
import { resolveTrainTimetableStations, type TrainTimetableQuery } from '../../trainTimetableStations';
import type { TransitLegDetail } from '../../../map/tmapApiCore';
import BrandedLoader from '../../../../ui/BrandedLoader';
import LoadingIndicator from '../../../../ui/LoadingIndicator';
import { useTimetablePanelMotion } from './useTimetablePanelMotion';
import { OfficialBookingAction, TRAIN_BOOKING_APP_URL, TRAIN_BOOKING_URL } from './TrainBookingAction';

const KINDS: { kind: IntercityKind; label: string }[] = [{ kind: "TRAIN", label: "기차" }, { kind: "EXPRESS_BUS", label: "고속버스" }, { kind: "INTERCITY_BUS", label: "시외버스" }];
const INTERCITY_BUS_DATE_NOTICE = "시외버스는 오늘 운행편만 조회할 수 있어요.";
const bookingDateFormatter = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric",
});
const bookingArrivalDateFormatter = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", month: "long", day: "numeric",
});
const bookingWeekdays = ["일", "월", "화", "수", "목", "금", "토"];
const departureHours = Array.from({ length: 24 }, (_, hour) => hour);
type Props = { importedTicket?: ImportedTrainTicket; kind?: IntercityKind | "COACH"; departureName?: string; arrivalName?: string; date: Date; targetArrivalAt?: Date; dark: boolean; visible?: boolean; onClose: () => void; onDismiss?: () => void; onSelect?: (selection: IntercitySelection, isCurrent: () => boolean) => Promise<void>;
    quickTrainRoute?: TransitLegDetail; initialKtxOnly?: boolean;
    initialTrainQuery?: TrainTimetableQuery; initialBookingService?: IntercityRideService; bookingMode?: boolean;
};

/** Lookup is read-only until the user confirms station mapping and applies a service. */
export default function IntercityTimetableSheet(props: Props) {
    const insets = useSafeAreaInsets();
    const { fontScale } = useWindowDimensions();
    const standardText = fontScale <= 1.35;
    const { quickTrainRoute, initialTrainQuery } = props;
    const initialStations = initialTrainQuery?.stations;
    const hasInitialStations = !!(initialStations?.departure && initialStations.arrival);
    const bookingMode = props.bookingMode ?? false;
    const bookingLayout = bookingMode && standardText;
    const visible = props.visible ?? true;
    const [kind, setKind] = useState<IntercityKind | undefined>(props.kind === "COACH" ? undefined : props.kind);
    const canChooseKind = !props.kind || props.kind === "COACH";
    const availableKinds = props.kind === "COACH" ? KINDS.filter(item => item.kind !== "TRAIN") : KINDS;
    const ticket = props.importedTicket?.kind === kind ? props.importedTicket : undefined;
    const [date, setDate] = useState(ticket?.departureAt.slice(0, 10) ?? initialTrainQuery?.date ?? koreaServiceDate(props.date));
    const [dateDraft, setDateDraft] = useState<Date>();
    const [departure, setDeparture] = useState<IntercityStop | undefined>(initialStations?.departure?.stop);
    const [arrival, setArrival] = useState<IntercityStop | undefined>(initialStations?.arrival?.stop);
    const [target, setTarget] = useState<"departure" | "arrival">();
    const [query, setQuery] = useState("");
    const [cities, setCities] = useState<IntercityCity[]>(initialStations?.cities ?? []);
    const [city, setCity] = useState<IntercityCity>();
    const stationSearchDrafts = useRef<Partial<Record<"departure" | "arrival", { query: string; city?: IntercityCity }>>>({
        departure: initialStations?.departure,
        arrival: initialStations?.arrival,
    });
    const [cityPickerOpen, setCityPickerOpen] = useState(false);
    const [stops, setStops] = useState<TimetablePage<IntercityStop>>();
    const [services, setServices] = useState<TimetablePage<IntercityRideService> | undefined>(
        !bookingMode && initialTrainQuery?.services?.status === 'AVAILABLE' ? initialTrainQuery.services : undefined,
    );
    const [filterBySchedule, setFilterBySchedule] = useState(!bookingMode);
    const [bookingService, setBookingService] = useState(props.initialBookingService);
    const [ktxOnly, setKtxOnly] = useState(!bookingMode && Boolean(props.initialKtxOnly));
    const [bookingGrade, setBookingGrade] = useState<TrainBookingGrade>("all");
    const [departureHour, setDepartureHour] = useState<number>();
    const [departureHoursOpen, setDepartureHoursOpen] = useState(false);
    const [bookingResultsOnly, setBookingResultsOnly] = useState(false);
    const [selected, setSelected] = useState<IntercityRideService>();
    const selectedFetchedAt = useRef<string | null | undefined>(undefined);
    const [confirmed, setConfirmed] = useState(false);
    const [boardingBuffer, setBoardingBuffer] = useState("0");
    const [alightingBuffer, setAlightingBuffer] = useState("0");
    const [loading, setLoading] = useState(Boolean(quickTrainRoute) && !hasInitialStations);
    const [error, setError] = useState("");
    const [buffersOpen, setBuffersOpen] = useState(false);
    const [editingBuffer, setEditingBuffer] = useState(false);
    const [loadingAction, setLoadingAction] = useState<"stations" | "lookup" | "connect" | undefined>(quickTrainRoute && !hasInitialStations ? "stations" : undefined);
    const [serviceResultRevision, setServiceResultRevision] = useState(0);
    const resultOpacity = useRef(new Animated.Value(1)).current;
    const animatedResultRevision = useRef(0);
    const panel = selected ? "confirm" : target ? "picker" : "lookup";
    const showLookup = panel === "lookup";
    const bookingLookup = bookingLayout && showLookup;
    const { reduceMotionEnabled, panelAnimatedStyle } = useTimetablePanelMotion(panel);
    useLayoutEffect(() => {
        const changed = animatedResultRevision.current !== serviceResultRevision;
        animatedResultRevision.current = serviceResultRevision;
        if (!changed || reduceMotionEnabled) {
            resultOpacity.setValue(1);
            return;
        }
        resultOpacity.setValue(0);
        const fade = Animated.timing(resultOpacity, {
            toValue: 1, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        });
        fade.start();
        return () => fade.stop();
    }, [reduceMotionEnabled, resultOpacity, serviceResultRevision]);
    const scroll = useRef<ScrollView>(null);
    const currentOffset = useRef(0);
    const lookupOffset = useRef(0);
    const lookupFocus = useRef<string | null>(null);
    const returnButton = useRef<React.ElementRef<typeof Pressable>>(null);
    const bookingConnectButton = useRef<React.ElementRef<typeof Pressable>>(null);
    const departureField = useRef<React.ElementRef<typeof Pressable>>(null);
    const arrivalField = useRef<React.ElementRef<typeof Pressable>>(null);
    const boardingMinutes = Number(boardingBuffer);
    const alightingMinutes = Number(alightingBuffer);
    const boardingValid = /^\d+$/.test(boardingBuffer) && isIntercityBufferMinutes(boardingMinutes, 0);
    const alightingValid = /^\d+$/.test(alightingBuffer) && isIntercityBufferMinutes(alightingMinutes, 0);
    const canConnect = !!props.onSelect && confirmed && boardingValid && alightingValid;
    const epoch = useRef(0);
    const requestInFlight = useRef(false);
    useLayoutEffect(() => {
        const frame = requestAnimationFrame(() => {
            scroll.current?.scrollTo({ y: panel === "lookup" ? lookupOffset.current : 0, animated: false });
            if (panel !== "lookup") return;
            const focus = lookupFocus.current;
            const button = focus === "departure" ? departureField.current
                : focus === "arrival" ? arrivalField.current : bookingConnectButton.current ?? returnButton.current;
            if (focus && button) AccessibilityInfo.sendAccessibilityEvent?.(button, "focus");
            lookupFocus.current = null;
        });
        return () => cancelAnimationFrame(frame);
    }, [panel]);
    useEffect(() => () => { epoch.current++; }, []);
    useEffect(() => {
        if (!visible || !quickTrainRoute || hasInitialStations) return;
        const leg = quickTrainRoute;
        const request = ++epoch.current;
        requestInFlight.current = true;
        async function prefillStations() {
            try {
                const { cities: nextCities, departure: from, arrival: to } = await resolveTrainTimetableStations(leg);
                if (epoch.current !== request) return;
                setCities(nextCities);
                if (from) setDeparture(from.stop);
                if (to) setArrival(to.stop);
                stationSearchDrafts.current = { departure: from, arrival: to };
            } catch {
                // The regular station picker remains available if prefill cannot resolve the provider IDs.
            } finally {
                if (epoch.current === request) {
                    requestInFlight.current = false;
                    setLoading(false);
                    setLoadingAction(undefined);
                }
            }
        }
        void prefillStations();
        return () => { if (epoch.current === request) epoch.current = request + 1; };
    }, [hasInitialStations, quickTrainRoute, visible]);
    const palette = props.dark ? { bg: "#15181D", card: "#252A32", text: "#F6F7FA", sub: "#B1B8C4", error: "#FF9D9B" } : { bg: "#FFFFFF", card: "#F1F4F8", text: "#172033", sub: "#536176", error: "#AE3036" };
    const bookingColors = props.dark ? {
        background: "#0F1117", surface: "#171A20", departure: "#22C55E", arrival: "#FF7777", accent: "#9FC8FF",
    } : { background: "#F2F4F8", surface: palette.bg, departure: "#117C3C", arrival: "#C53539", accent: "#185ACC" };
    const textStyle = { color: palette.text };
    const stationFailure = standardText
        ? `${kind === "TRAIN" ? "역" : "터미널"} 목록을 불러오지 못했어요.`
        : undefined;
    const selectService = (service: IntercityRideService, fetchedAt = services?.fetchedAt) => {
        if (Date.parse(service.departureAt) <= Date.now()) {
            setError("예정 출발 시각이 지났어요. 다른 운행편을 선택해 주세요.");
            return;
        }
        lookupOffset.current = currentOffset.current;
        lookupFocus.current = service.id;
        setDateDraft(undefined);
        invalidate();
        selectedFetchedAt.current = fetchedAt;
        setSelected(service);
        setConfirmed(false);
        setEditingBuffer(false);
    };
    const close = () => {
        invalidate();
        setDateDraft(undefined);
        props.onClose();
    };
    const invalidate = (preserveError = false) => {
        epoch.current++;
        requestInFlight.current = false;
        setLoading(false);
        setLoadingAction(undefined);
        if (!preserveError) setError("");
    };
    const load = async (task: () => Promise<void>, action?: "lookup" | "connect", failureMessage?: string) => {
        const request = epoch.current;
        requestInFlight.current = true;
        setError(""); setLoading(true); setLoadingAction(action);
        try { await task(); } catch {
            if (request === epoch.current) setError(failureMessage ?? "정보를 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.");
        }
        finally {
            if (request === epoch.current) {
                requestInFlight.current = false;
                setLoading(false);
                setLoadingAction(undefined);
            }
        }
    };
    const button = (label: string, onPress: () => void, active = false, disabled = false, focusKey?: string, pendingLabel?: string, accessibilityLabel = label, emphasizedLookup = false) => {
        const isKind = availableKinds.some(item => item.label === label);
        const backgroundColor = isKind
            ? active ? props.dark ? "#343B46" : "#FFFFFF" : "transparent"
            : active ? "#2457C5" : palette.card;
        const color = isKind && active ? props.dark ? "#9FC8FF" : "#185ACC" : active && !isKind ? "#FFFFFF" : palette.text;
        const unavailable = disabled || loading;
        const busy = !!pendingLabel;
        const opacity = unavailable && !busy ? .5 : 1;
        return (
        <Pressable ref={focusKey && lookupFocus.current === focusKey ? returnButton : undefined}
            accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={unavailable} onPress={onPress}
            accessibilityState={{ disabled: unavailable, busy, ...(isKind ? { selected: active } : {}) }}
            style={({ pressed }) => [s.button, isKind && s.kindButton, active && !isKind && s.primaryButton,
                emphasizedLookup && s.bookingPrimaryButton, { backgroundColor, opacity: pressed && !unavailable ? 0.65 : opacity }]}>
            <Text style={[s.buttonText, isKind && s.kindButtonText, emphasizedLookup && s.bookingPrimaryText, { color }]}>{pendingLabel ?? label}</Text>
            {busy && <LoadingIndicator tone="inverse" delayMs={150} />}
        </Pressable>
        );
    };
    const openPicker = (next: "departure" | "arrival") => {
        if (!kind) return;
        lookupOffset.current = currentOffset.current;
        lookupFocus.current = next;
        setDateDraft(undefined);
        setDepartureHoursOpen(false);
        invalidate(); setTarget(next); setStops(undefined); setCityPickerOpen(false);
        const saved = stationSearchDrafts.current[next];
        setCity(saved?.city);
        setQuery(saved?.query ?? (next === "departure" ? departure?.name ?? props.departureName : arrival?.name ?? props.arrivalName) ?? "");
        if (kind === "TRAIN" && !cities.length) loadCities();
    };
    const loadCities = () => {
        if (kind !== "TRAIN") return;
        const request = ++epoch.current;
        load(async () => {
            const result = await getIntercityCities(kind);
            if (request !== epoch.current) return;
            setCities(result.items);
            if (result.status !== "AVAILABLE") setError(result.status === "PROVIDER_UNAVAILABLE" && stationFailure
                ? stationFailure : timetableStatusMessage(result.status, result.message));
        }, undefined, stationFailure);
    };
    const pointField = (which: "departure" | "arrival", stop?: IntercityStop) => {
        const label = which === "departure" ? "출발" : "도착";
        const disabled = !kind || loading;
        const routeStation = which === "departure" ? props.departureName : props.arrivalName;
        const stopLabel = stop ? (quickTrainRoute ? trainStationLabel(stop.name) : stop.name) : "역·터미널 선택";
        return <Pressable ref={which === "departure" ? departureField : arrivalField}
            accessibilityRole="button" accessibilityLabel={`${label} ${stop?.name ?? "역·터미널 선택"}`}
            accessibilityState={{ disabled }} disabled={disabled} onPress={() => openPicker(which)}
            style={({ pressed }) => [s.pointField, bookingLookup && s.bookingStation,
                !bookingLookup && which === "arrival" && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dividerColor },
                { opacity: disabled ? 0.5 : pressed ? 0.65 : 1 }]}>
            {bookingLookup ? (
                <Ionicons accessible={false} name={which === "departure" ? "navigate-outline" : "location-outline"} size={20}
                    color={which === "departure" ? bookingColors.departure : bookingColors.arrival} />
            ) : <Text style={[s.fieldLabel, { color: palette.sub }]}>{label}</Text>}
            <View style={s.pointValue}>
                {bookingLookup && <Text style={[s.fieldLabel, { color: palette.sub }]}>{label}역</Text>}
                <Text numberOfLines={2} style={[s.body, bookingLookup && s.bookingStationName, { color: stop ? palette.text : palette.sub }]}>
                    {bookingLookup && !stop ? routeStation ?? "역 선택" : stopLabel}
                </Text>
                {stop && !quickTrainRoute && <Text style={[s.note, { color: palette.sub }]}>{stop.cityName} {stop.id}</Text>}
                {!bookingLookup && !stop && quickTrainRoute && routeStation && <Text style={[s.note, { color: palette.sub }]}>{routeStation}</Text>}
            </View>
            <Ionicons accessible={false} name={bookingLookup ? "search-outline" : "chevron-forward-outline"} size={18} color={palette.sub} />
        </Pressable>;
    };
    const findStops = (page = 1) => {
        if (!kind || (kind === "TRAIN" && !city) || requestInFlight.current) return;
        Keyboard.dismiss();
        setCityPickerOpen(false);
        const request = ++epoch.current;
        load(async () => {
            const result = await getIntercityStops({ kind, cityCode: city?.code, query, page });
            if (request !== epoch.current) return;
            setStops(previous => ({ ...result, items: page > 1 ? [...previous?.items ?? [], ...result.items] : result.items }));
            if (result.status !== "AVAILABLE" && result.status !== "NO_SERVICES") {
                setError(result.status === "PROVIDER_UNAVAILABLE" && stationFailure
                    ? stationFailure : timetableStatusMessage(result.status, result.message));
            }
        }, undefined, stationFailure);
    };
    const findServices = (page = 1) => {
        if (!kind || !departure || !arrival || !isServiceDate(date) || requestInFlight.current) return;
        const request = ++epoch.current;
        load(async () => {
            const result = await getIntercityServices({ kind, departureId: departure.id, arrivalId: arrival.id, date, page });
            if (request !== epoch.current) return;
            if (page > 1 && result.status !== "AVAILABLE" && result.status !== "NO_SERVICES") {
                setError(timetableStatusMessage(result.status, result.message));
                return;
            }
            const items = result.items.map(item => nameIntercityServiceStations(item, departure, arrival));
            setServices(previous => page > 1 && previous ? {
                ...result, status: previous.status, items: [...previous.items, ...items],
            } : { ...result, items });
            if (page === 1) {
                setServiceResultRevision(previous => previous + 1);
                if (bookingLayout && (result.status === "AVAILABLE" || result.status === "NO_SERVICES")) {
                    setBookingResultsOnly(true);
                    scroll.current?.scrollTo({ y: 0, animated: false });
                }
            }
        }, page === 1 ? "lookup" : undefined);
    };
    const connect = () => {
        if (!selected || !canConnect || requestInFlight.current) return;
        Keyboard.dismiss();
        const request = ++epoch.current;
        load(async () => {
            try {
                await props.onSelect?.({
                    service: selected,
                    fetchedAt: selected.timingBasis === "TICKET" ? ticket?.confirmedAt ?? "" : selectedFetchedAt.current ?? "",
                    boardingBufferMinutes: boardingMinutes,
                    alightingBufferMinutes: alightingMinutes,
                    mappingConfirmed: confirmed,
                }, () => request === epoch.current);
                if (request === epoch.current) close();
            } catch (cause) {
                if (request === epoch.current) setError(cause instanceof Error ? cause.message : "연결 경로를 확인하지 못했습니다.");
            }
        }, "connect");
    };
    const returnToLookup = () => {
        Keyboard.dismiss();
        if (target) stationSearchDrafts.current[target] = { query, city };
        invalidate();
        setTarget(undefined);
        setSelected(undefined);
        setConfirmed(false);
        setEditingBuffer(false);
    };
    const title = selected ? "운행편 연결 확인" : target ? `${target === "departure" ? "출발" : "도착"} 역·터미널 선택` :
        bookingMode ? "기차 조회·예매" : quickTrainRoute ? "기차 시간표" : kind ? `${KINDS.find(item => item.kind === kind)?.label} 운행 시간표` : props.kind === "COACH" ? "버스 운행 시간표" : "운행 시간표";
    const emptyStops = !!stops && (stops.status === "AVAILABLE" || stops.status === "NO_SERVICES") && stops.items.length === 0;
    const deadline = props.targetArrivalAt?.getTime();
    const now = Date.now();
    const allServices = services?.items ?? [];
    const currentBooking = bookingService && bookingService.departureId === departure?.id && bookingService.arrivalId === arrival?.id &&
        bookingService.serviceDate === date && Date.parse(bookingService.departureAt) > now ? bookingService : undefined;
    const currentBookingFetchedAt = currentBooking && services?.items.some(item => item.id === currentBooking.id)
        ? services.fetchedAt : currentBooking?.id === props.initialBookingService?.id ? initialTrainQuery?.services?.fetchedAt : undefined;
    const canAttachBooking = !!(currentBooking && props.onSelect &&
        (deadline === undefined || Date.parse(currentBooking.arrivalAt) <= deadline));
    const displayedServices = allServices.filter(item => (!bookingMode || bookingResultsOnly || item.id !== currentBooking?.id)
        && (bookingLayout ? matchesTrainBookingGrade(bookingGrade, item.grade) : !ktxOnly || isKtxService(item.grade))
        && (!bookingLayout || departureHour === undefined || Number(serviceTime(item.departureAt).slice(0, 2)) >= departureHour)
        && (!bookingMode || Date.parse(item.departureAt) > now)
        && (deadline === undefined || !filterBySchedule || (Date.parse(item.departureAt) > now && Date.parse(item.arrivalAt) <= deadline)));
    const bookingDateValue = isServiceDate(date) ? new Date(`${date}T12:00:00+09:00`) : undefined;
    const bookingDateLabel = bookingDateValue
        ? `${bookingDateFormatter.format(bookingDateValue)} (${bookingWeekdays[bookingDateValue.getUTCDay()]})`
        : "날짜 선택";
    const departureHourLabel = departureHour === undefined ? "하루 전체" : `${departureHour}시 이후`;
    const bookingFiltersActive = bookingGrade !== "all" || departureHour !== undefined || filterBySchedule;
    const editBookingCriteria = () => {
        setBookingResultsOnly(false);
        setDepartureHoursOpen(false);
        scroll.current?.scrollTo({ y: 0, animated: false });
    };
    const chooseBookingRide = (item: IntercityRideService) => {
        setBookingService(item);
        editBookingCriteria();
    };
    const deadlineLabel = props.targetArrivalAt?.toLocaleString("ko-KR", {
        timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
    const usesCalendarDatePicker = Platform.OS === "ios" && standardText;
    const lookupDisabled = !departure || !arrival || departure.id === arrival.id || !isServiceDate(date);
    const unsupportedBusDate = standardText && kind === "INTERCITY_BUS" && services?.status === "DATE_UNSUPPORTED";
    const dividerColor = props.dark ? "#343B46" : "#D8DEE8";
    const bookingSurface = { borderColor: dividerColor, backgroundColor: bookingColors.surface };
    const retryCities = kind === "TRAIN" && !cities.length;
    const retryStationLabel = retryCities ? "역 지역 목록 다시 불러오기" : "역 터미널 검색 다시 시도";
    const retryStationLookup = () => {
        invalidate();
        if (retryCities) loadCities(); else findStops();
    };
    const lookupLabel = bookingMode ? (bookingLayout ? "시간표 조회" : "열차 조회") : quickTrainRoute ? "시간표 조회" : "운행편 조회";
    const lookupAction = button(lookupLabel,
        () => { Keyboard.dismiss(); setDepartureHoursOpen(false); findServices(); }, true, lookupDisabled || !!dateDraft, undefined,
        loadingAction === "stations" ? "역 확인 중" : loadingAction === "lookup" ? "조회 중" : undefined, lookupLabel, bookingLookup);
    const dateField = <>
        {usesCalendarDatePicker ? <Pressable
            accessibilityRole="button"
            accessibilityLabel={`운행일, ${date}`}
            accessibilityHint="한국 시간 기준"
            accessibilityState={{ expanded: !!dateDraft, disabled: loading }}
            disabled={loading}
            onPress={() => {
                setDepartureHoursOpen(false);
                setDateDraft(dateDraft ? undefined : new Date(`${isServiceDate(date) ? date : koreaServiceDate(props.date)}T12:00:00+09:00`));
            }}
            style={({ pressed }) => [
                s.pointField, bookingLookup ? s.bookingDate : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dividerColor },
                { opacity: pressed ? 0.65 : 1 },
            ]}
        >
            {bookingLookup ? <>
                <Ionicons accessible={false} name="calendar-outline" size={20} color={palette.sub} />
                <View style={s.pointValue}>
                    <Text style={[s.fieldLabel, { color: palette.sub }]}>운행일</Text>
                    <Text style={[s.bookingDateText, textStyle]}>
                        {bookingDateLabel}
                    </Text>
                </View>
                <Ionicons accessible={false} name={dateDraft ? "chevron-up-outline" : "chevron-down-outline"} size={16} color={palette.sub} />
            </> : <>
                <Text style={[s.fieldLabel, { color: palette.sub }]}>운행일</Text>
                <Text style={[s.pointValue, s.body, textStyle]}>{date.replace(/-/g, '. ')}.</Text>
                <Ionicons accessible={false} name="calendar-outline" size={18} color={palette.sub} />
            </>}
        </Pressable> : <View style={[s.pointField, bookingLookup ? s.bookingDate : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dividerColor }]}>
            <Text style={[s.fieldLabel, { color: palette.sub }]}>운행일</Text>
            <TextInput accessibilityLabel="운행일" accessibilityHint="한국 시간 기준"
                value={date} editable={!loading} placeholder="YYYY-MM-DD" placeholderTextColor={palette.sub}
                autoCorrect={false} onChangeText={value => { invalidate(); setDate(value); setServices(undefined); }}
                style={[s.dateInput, textStyle]} />
        </View>}
        {usesCalendarDatePicker && dateDraft && (
            <View style={[s.datePickerPanel, { borderTopColor: dividerColor }]}>
                <DateTimePicker
                    testID="intercity-service-date-picker"
                    value={dateDraft}
                    mode="date"
                    display="inline"
                    locale="ko-KR"
                    timeZoneName="Asia/Seoul"
                    themeVariant={props.dark ? "dark" : "light"}
                    onChange={(_event, value) => { if (value) setDateDraft(value); }}
                />
                <View style={s.datePickerActions}>
                    {button("취소", () => setDateDraft(undefined), false, false, undefined, undefined, "운행일 선택 취소")}
                    {button("적용", () => {
                        const nextDate = koreaServiceDate(dateDraft);
                        setDateDraft(undefined);
                        if (nextDate === date) return;
                        invalidate();
                        setDate(nextDate);
                        setServices(undefined);
                    }, true, false, undefined, undefined, "운행일 적용")}
                </View>
            </View>
        )}
    </>;
    const departureTimeField = (compact = false) => <>
        <Pressable accessibilityRole="button" accessibilityLabel={`출발 시간, ${departureHourLabel}`}
            accessibilityState={{ expanded: departureHoursOpen, disabled: loading }} disabled={loading}
            onPress={() => {
                setDateDraft(undefined);
                setDepartureHoursOpen(value => !value);
            }}
            style={({ pressed }) => [
                compact ? s.bookingResultTime : [s.pointField, s.bookingDate, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dividerColor }],
                { opacity: pressed ? 0.65 : 1 },
            ]}>
            <Ionicons accessible={false} name="time-outline" size={compact ? 16 : 20} color={palette.sub} />
            {compact
                ? <Text style={[s.bookingLinkText, textStyle]}>{departureHour === undefined ? "모든 출발 시간" : `${departureHourLabel} 출발`}</Text>
                : <View style={s.pointValue}>
                    <Text style={[s.fieldLabel, { color: palette.sub }]}>출발 시간</Text>
                    <Text style={[s.bookingDateText, textStyle]}>{departureHourLabel}</Text>
                </View>}
            <Ionicons accessible={false} name={departureHoursOpen ? "chevron-up-outline" : "chevron-down-outline"} size={16} color={palette.sub} />
        </Pressable>
    </>;
    const departureHourChoices = departureHoursOpen && (
        <View style={[s.bookingHourPanel, { borderTopColor: dividerColor }]}>
            <View style={s.bookingHourGrid}>
                {[undefined, ...departureHours].map(hour => {
                    const active = departureHour === hour;
                    const label = hour === undefined ? "하루 전체" : `${hour}시`;
                    return <Pressable key={label} accessibilityRole="button"
                        accessibilityLabel={hour === undefined ? "하루 전체 출발" : `${hour}시 이후 출발`}
                        accessibilityState={{ selected: active }} onPress={() => {
                            setDepartureHour(hour);
                            setDepartureHoursOpen(false);
                        }}
                        style={[s.bookingHour, hour === undefined && s.bookingHourAll,
                            active && { backgroundColor: props.dark ? "#193357" : "#EAF2FF" }]}>
                        <Text style={[s.bookingLinkText, { color: active ? bookingColors.accent : palette.text }]}>{label}</Text>
                    </Pressable>;
                })}
            </View>
        </View>
    );
    return <Modal visible={props.visible ?? true} animationType={reduceMotionEnabled ? "none" : "slide"}
        presentationStyle={bookingLayout ? "fullScreen" : "pageSheet"} statusBarTranslucent={bookingLayout && Platform.OS === "android"}
        onRequestClose={bookingLookup && bookingResultsOnly ? editBookingCriteria : close} onDismiss={props.onDismiss}>
        {bookingLayout && <StatusBar barStyle={props.dark ? "light-content" : "dark-content"} />}
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={[s.screen, { backgroundColor: bookingLookup ? bookingColors.background : palette.bg }]}>
          <View style={[s.sheetContent, { paddingBottom: Math.max(insets.bottom, 16),
              paddingTop: bookingLayout ? insets.top + 8 : 16 }]}>
            <View style={[s.header, bookingLookup && s.bookingHeader]}>
                {bookingLookup && (
                    <Pressable accessibilityRole="button" accessibilityLabel={bookingResultsOnly ? "조회 조건으로 돌아가기" : "시간표 닫기"}
                        onPress={bookingResultsOnly ? editBookingCriteria : close}
                        style={({ pressed }) => [s.navigationButton, { opacity: pressed ? 0.6 : 1 }]}>
                        <Ionicons accessible={false} name="chevron-back-outline" size={23} color={palette.text} />
                    </Pressable>
                )}
                {!showLookup && (
                    <Pressable accessibilityRole="button"
                        accessibilityLabel={selected ? "운행편 선택 취소" : "역 터미널 선택 취소"}
                        onPress={returnToLookup} style={s.navigationButton}>
                        <Ionicons accessible={false} name="chevron-back-outline" size={22} color={palette.text} />
                    </Pressable>
                )}
                <View style={s.heading}>
                    <Text accessibilityRole="header" style={[s.title, bookingLookup && s.bookingTitle, textStyle]}>{title}</Text>
                    {!bookingLookup && <Text style={[s.note, { color: palette.sub }]}>
                        {selected ? "승하차 장소를 확인한 뒤 경로에 연결합니다."
                            : target ? "같은 이름의 역·터미널은 지역과 식별 번호를 확인해 선택하세요."
                            : quickTrainRoute ? "국토교통부 TAGO" : "공공 운행 시간표"}
                    </Text>}
                </View>
                {!bookingLookup && <Pressable accessibilityRole="button" accessibilityLabel="시간표 닫기" onPress={close}
                    style={[s.navigationButton, { backgroundColor: palette.card }]}>
                    <Ionicons accessible={false} name="close-outline" size={22} color={palette.text} />
                </Pressable>}
            </View>
            <ScrollView ref={scroll} testID="intercity-timetable-scroll" keyboardShouldPersistTaps="handled"
                style={s.scroll} contentContainerStyle={[s.content, bookingLookup && s.bookingContent]} scrollEventThrottle={16}
                onScroll={event => { currentOffset.current = event.nativeEvent.contentOffset.y; }}>
                {showLookup && ticket && button("가져온 승차 시각 적용", () => selectService(ticketRideService(ticket)),
                    false, Date.parse(ticket.departureAt) <= Date.now(), ticket.id)}
                <Animated.View style={[s.panel, panelAnimatedStyle]}>
                {selected ? <>
                    <View style={[s.service, { backgroundColor: palette.card }]}>
                        <Text style={[s.subtitle, textStyle]}>{serviceTimeRange(selected)}</Text>
                        <Text style={[s.body, textStyle]}>{selected.departureName} → {selected.arrivalName} · {[selected.grade, selected.trainNumber].filter(Boolean).join(" ")}</Text>
                        <Text style={[s.note, { color: palette.sub }]}>{selected.serviceDate} · {selected.timingBasis === "TICKET" ? "입력한 운행 시각" : "공공 시간표"}</Text>
                    </View>
                    <Text style={[s.body, textStyle]}>현재 경로: {props.departureName} → {props.arrivalName}</Text>
                    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: confirmed, disabled: loading }}
                        accessibilityLabel={confirmed ? "같은 승하차 장소 확인됨" : "같은 승하차 장소입니다"}
                        disabled={loading} onPress={() => setConfirmed(value => !value)} style={s.confirmPoint}>
                        <Ionicons accessible={false} name={confirmed ? "checkbox-outline" : "square-outline"} size={20} color={palette.text} />
                        <Text style={[s.body, s.heading, textStyle]}>같은 승하차 장소입니다</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel="여유시간 설정"
                        accessibilityState={{ expanded: buffersOpen }} onPress={() => setBuffersOpen(value => !value)}
                        style={s.confirmPoint}>
                        <Text style={[s.body, { color: palette.sub }]}>여유시간{boardingMinutes + alightingMinutes > 0 ? ` ${boardingMinutes + alightingMinutes}분` : ' 추가'}</Text>
                        <Ionicons accessible={false} name={buffersOpen ? "chevron-up-outline" : "chevron-down-outline"} size={16} color={palette.sub} />
                    </Pressable>
                    {buffersOpen && <View style={[s.buffers, fontScale > 1.35 && s.stackedBuffers]}>
                        {([
                            { label: "출발 전 여유", range: "0~120분", value: boardingBuffer, valid: boardingValid, update: setBoardingBuffer },
                            { label: "하차 후 여유", range: "0~120분", value: alightingBuffer, valid: alightingValid, update: setAlightingBuffer },
                        ] as const).map(({ label, range, value, valid, update }) => (
                            <View key={label} style={s.heading}>
                                <Text style={[s.fieldLabel, { color: palette.sub }]}>{label} ({range})</Text>
                                <TextInput accessibilityLabel={label} keyboardType="number-pad" value={value}
                                    editable={!loading} onChangeText={update}
                                    onFocus={() => setEditingBuffer(true)} onBlur={() => setEditingBuffer(false)}
                                    style={[s.input, textStyle, { backgroundColor: palette.card }]} />
                                {!valid && <Text accessibilityRole="alert" style={[s.note, { color: palette.error }]}>{range}으로 입력해 주세요.</Text>}
                            </View>
                        ))}
                    </View>}
                    {editingBuffer && (
                        <Pressable accessibilityRole="button" onPress={Keyboard.dismiss} style={s.keyboardDone}>
                            <Text style={[s.buttonText, { color: props.dark ? "#9FC8FF" : "#185ACC" }]}>입력 완료</Text>
                        </Pressable>
                    )}
                    <Text style={[s.note, { color: palette.sub }]}>선택한 운행편 시각은 그대로 두고, 역·터미널을 오가는 경로만 다시 찾아요.</Text>
                </> : !target ? <>
                    {canChooseKind && <View style={[s.row, { backgroundColor: palette.card }]}>{availableKinds.map(item => <View key={item.kind} style={s.kindOption}>{button(item.label, () => {
                        if (kind === item.kind) return;
                        setDateDraft(undefined);
                        stationSearchDrafts.current = {};
                        invalidate(); setKind(item.kind); setDeparture(undefined); setArrival(undefined); setServices(undefined); setCity(undefined); setCities([]);
                    }, kind === item.kind)}</View>)}</View>}
                    {!kind && <Text style={[s.body, textStyle]}>{props.kind === "COACH" ? "버스 종류를 선택해 주세요." : "교통수단을 선택해 주세요."}</Text>}
                    {!bookingResultsOnly && <View style={[s.pointGroup, bookingLookup ? [s.bookingGroup, bookingSurface] : { backgroundColor: palette.card }]}>
                        {pointField("departure", departure)}
                        {bookingLookup && <View style={[s.bookingStationDivider, { backgroundColor: dividerColor }]} />}
                        {pointField("arrival", arrival)}
                        {!bookingLookup && dateField}
                    </View>}
                    {bookingLookup && !bookingResultsOnly && <View style={[s.bookingGroup, bookingSurface]}>
                        {dateField}{departureTimeField()}{departureHourChoices}
                    </View>}
                    {bookingLookup && !bookingResultsOnly && quickTrainRoute && lookupAction}
                    {bookingLookup && !bookingResultsOnly && currentBooking && (
                        <View style={s.bookingSelection}>
                            <Text accessibilityRole="header" style={[s.bookingSectionTitle, textStyle]}>선택한 열차</Text>
                            <View style={[s.bookingGroup, bookingSurface]}>
                                <View testID="train-booking-selected-service" style={s.bookingRide}>
                                    <Ionicons accessible={false} name="train-outline" size={20} color={bookingColors.accent} />
                                    <View style={s.heading}>
                                        <Text style={[s.bookingTime, s.trainClock, textStyle]}>{serviceTimeRange(currentBooking)}</Text>
                                        <Text style={[s.note, { color: palette.sub }]}>{formatIntercityServiceDetails(currentBooking)}</Text>
                                    </View>
                                </View>
                                <View style={[s.bookingRideActions, { borderTopColor: dividerColor }]}>
                                    {canAttachBooking && <Pressable ref={bookingConnectButton} accessibilityRole="button" accessibilityLabel="일정에 연결"
                                        onPress={() => selectService(currentBooking, currentBookingFetchedAt)}
                                        disabled={loading} accessibilityState={{ disabled: loading }}
                                        style={({ pressed }) => [s.bookingScheduleLink, { opacity: pressed || loading ? 0.6 : 1 }]}>
                                        <Text style={[s.bookingLinkText, { color: palette.sub }]}>일정에 연결</Text>
                                    </Pressable>}
                                    <OfficialBookingAction inline dark={props.dark} appURL={TRAIN_BOOKING_APP_URL} webURL={TRAIN_BOOKING_URL}
                                        name="코레일" label="코레일에서 예매" hint="코레일에서 좌석을 확인합니다." allowWebFallback />
                                </View>
                            </View>
                        </View>
                    )}
                    {!bookingLookup && bookingMode && currentBooking && (
                        <View testID="train-booking-selected-service" style={[s.bookingSummary, { borderColor: dividerColor }]}>
                            <Ionicons accessible={false} name="train-outline" size={20} color={props.dark ? "#9FC8FF" : "#185ACC"} />
                            <View style={s.heading}>
                                <Text style={[s.subtitle, s.trainClock, textStyle]}>{serviceTimeRange(currentBooking)}</Text>
                                <Text style={[s.note, { color: palette.sub }]}>{formatIntercityServiceDetails(currentBooking)}</Text>
                            </View>
                        </View>
                    )}
                    {!bookingLookup && quickTrainRoute && lookupAction}
                    {!bookingLookup && bookingMode && currentBooking && (
                        <OfficialBookingAction dark={props.dark} appURL={TRAIN_BOOKING_APP_URL} webURL={TRAIN_BOOKING_URL}
                            name="코레일" label="코레일에서 예매" note="좌석은 코레일에서 확인해 주세요." allowWebFallback />
                    )}
                    {!bookingLookup && canAttachBooking && currentBooking &&
                        button("이 열차를 일정에 연결", () => selectService(currentBooking, currentBookingFetchedAt))}
                    {!isServiceDate(date) && <Text style={[s.body, textStyle]}>날짜를 YYYY-MM-DD로 입력해 주세요.</Text>}
                    {kind === "INTERCITY_BUS" && !unsupportedBusDate && (
                        <Text style={[s.note, { color: palette.sub }]}>{INTERCITY_BUS_DATE_NOTICE}</Text>
                    )}
                    {bookingLookup && !bookingResultsOnly && services && services.status !== "AVAILABLE" && services.status !== "NO_SERVICES" &&
                        <Text accessibilityRole="alert" style={[s.body, { color: palette.error }]}>
                            {timetableStatusMessage(services.status, services.message)}
                        </Text>}
                    {services && (!bookingLookup || bookingResultsOnly) && <Animated.View style={[s.panel, bookingLookup && s.bookingResults, { opacity: resultOpacity }]}>
                        {services.status !== "AVAILABLE" && !(bookingLookup && services.status === "NO_SERVICES") && (
                            <Text accessibilityRole="alert" style={[s.body, textStyle]}>
                                {unsupportedBusDate
                                    ? INTERCITY_BUS_DATE_NOTICE
                                    : timetableStatusMessage(services.status, services.message)}
                            </Text>
                        )}
                        {bookingLookup && <>
                            <View style={[s.bookingResultHeader, { borderBottomColor: dividerColor }]}>
                                <View style={s.heading}>
                                    <Text accessibilityRole="header" style={[s.bookingResultTitle, textStyle]}>
                                        {departure && trainStationLabel(departure.name)} → {arrival && trainStationLabel(arrival.name)}
                                    </Text>
                                    <Text style={[s.note, { color: palette.sub }]}>{bookingDateLabel}</Text>
                                </View>
                                <Pressable accessibilityRole="button" accessibilityLabel="조건 변경" onPress={editBookingCriteria} style={s.bookingResultTime}>
                                    <Text style={[s.bookingLinkText, { color: bookingColors.accent }]}>조건 변경</Text>
                                </Pressable>
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
                                contentContainerStyle={s.trainGrades}>
                                {trainBookingGrades.map(({ id, label }) => {
                                    const active = id === bookingGrade;
                                    const color = active ? bookingColors.accent : palette.sub;
                                    return <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: active }}
                                        onPress={() => setBookingGrade(id)}
                                        style={[s.trainGrade, s.bookingGrade, { borderBottomColor: active ? color : dividerColor }]}>
                                        <Text style={[s.bookingLinkText, { color }]}>{label}</Text>
                                    </Pressable>;
                                })}
                            </ScrollView>
                            <View style={[s.bookingResultsToolbar, { borderBottomColor: dividerColor }]}>
                                {departureTimeField(true)}
                                <Text accessibilityRole="header" style={[s.note, { color: palette.sub }]}>운행편 {displayedServices.length}개</Text>
                            </View>
                            {departureHourChoices}
                        </>}
                        {!bookingLookup && quickTrainRoute && services.status === "AVAILABLE" && <View style={s.trainGrades}>
                            {(['전체', 'KTX'] as const).map((label, index) => {
                                const selectedGrade = ktxOnly === Boolean(index);
                                const color = selectedGrade ? (props.dark ? "#9FC8FF" : "#185ACC") : palette.sub;
                                return <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: selectedGrade }}
                                    onPress={() => setKtxOnly(Boolean(index))}
                                    style={[s.trainGrade, { borderBottomColor: selectedGrade ? color : dividerColor }]}>
                                    <Text style={[s.buttonText, { color }]}>{label}</Text>
                                </Pressable>;
                            })}
                        </View>}
                        {(services.status === "AVAILABLE" || bookingLookup && filterBySchedule) && deadline !== undefined && <Pressable
                            accessibilityRole="checkbox" accessibilityLabel="일정에 맞는 운행편만 보기"
                            accessibilityHint={`출발 전이며 ${deadlineLabel}까지 ${arrival?.name}에 도착하는 편`}
                            accessibilityState={{ checked: filterBySchedule }}
                            onPress={() => setFilterBySchedule(value => !value)} style={s.confirmPoint}>
                            <Ionicons accessible={false} name={filterBySchedule ? "checkbox-outline" : "square-outline"} size={20} color={palette.text} />
                            <View style={s.heading}>
                                <Text style={[s.body, textStyle]}>일정에 맞는 운행편만 보기</Text>
                                {!bookingLookup && <Text style={[s.note, { color: palette.sub }]}>출발 전 · {deadlineLabel}까지 {arrival?.name} 도착</Text>}
                            </View>
                        </Pressable>}
                        {quickTrainRoute && !bookingMode && ktxOnly && services.status === "AVAILABLE" && allServices.some(item => isKtxService(item.grade)) &&
                            <OfficialBookingAction dark={props.dark} appURL={TRAIN_BOOKING_APP_URL} webURL={TRAIN_BOOKING_URL}
                                name="코레일" label="코레일에서 예매" note="역과 날짜는 코레일에서 선택해 주세요." />}
                        {!bookingLookup && services.status === "AVAILABLE" && <Text accessibilityLabel={`운행편 ${displayedServices.length}개`} style={[s.subtitle, textStyle]}>
                            {bookingMode && currentBooking ? "다른 운행편" : "조회된 운행편"} {displayedServices.length}개
                        </Text>}
                        {bookingLookup && !services.hasMore && displayedServices.length === 0 &&
                            (services.status === "AVAILABLE" || services.status === "NO_SERVICES") && (
                            <View style={[s.bookingEmpty, bookingSurface]}>
                                <Text accessibilityRole="header" style={[s.bookingSectionTitle, textStyle]}>
                                    {bookingFiltersActive ? "조건에 맞는 열차가 없어요" : "조회된 열차가 없어요"}
                                </Text>
                                <Text style={[s.note, s.bookingEmptyText, { color: palette.sub }]}>
                                    {bookingFiltersActive ? "출발 시간이나 열차 종류를 바꿔보세요." : "다른 역이나 날짜를 선택해 보세요."}
                                </Text>
                                <Pressable accessibilityRole="button" accessibilityLabel={bookingFiltersActive ? "필터 초기화" : "역·날짜 변경"}
                                    style={s.bookingResultTime} onPress={() => {
                                    if (!bookingFiltersActive) {
                                        editBookingCriteria();
                                        return;
                                    }
                                    setBookingGrade("all");
                                    setDepartureHour(undefined);
                                    setDepartureHoursOpen(false);
                                    setFilterBySchedule(false);
                                }}>
                                    <Ionicons accessible={false} name={bookingFiltersActive ? "refresh-outline" : "options-outline"}
                                        size={16} color={bookingColors.accent} />
                                    <Text style={[s.bookingLinkText, { color: bookingColors.accent }]}>
                                        {bookingFiltersActive ? "필터 초기화" : "역·날짜 변경"}
                                    </Text>
                                </Pressable>
                            </View>
                        )}
                        {!bookingLookup && services.status === "AVAILABLE" && allServices.length > 0 && displayedServices.length === 0 && !(bookingMode && currentBooking) &&
                            <Text style={[s.body, textStyle]}>선택한 시간에 맞는 운행편이 없어요.</Text>}
                        {displayedServices.map(item => {
                            const label = `${serviceTime(item.departureAt)} ${item.trainNumber ?? item.grade ?? ""} 운행편 선택`;
                            const departed = Date.parse(item.departureAt) <= now;
                            const arrivesLate = !bookingMode && deadline !== undefined && Date.parse(item.arrivalAt) > deadline;
                            if (bookingLookup) {
                                const arrivalMs = Date.parse(item.arrivalAt);
                                const elapsed = (arrivalMs - Date.parse(item.departureAt)) / 60_000;
                                const fare = item.fare != null ? `${item.fare.toLocaleString("ko-KR")}원` : undefined;
                                const arrivalDateLabel = Number.isFinite(arrivalMs) && item.departureAt.slice(0, 10) !== item.arrivalAt.slice(0, 10)
                                    ? `${bookingArrivalDateFormatter.format(arrivalMs)} 도착` : undefined;
                                const details = [arrivalDateLabel, Number.isFinite(elapsed) && elapsed > 0 ? formatRouteDuration(elapsed) : undefined, fare]
                                    .filter(Boolean).join(" · ");
                                return <View key={item.id} style={[s.bookingServiceRow, { borderBottomColor: dividerColor }]}>
                                    <Pressable accessibilityRole="button" accessibilityLabel={label}
                                        accessibilityHint={[formatIntercityServiceDetails(item), details].filter(Boolean).join(", ")}
                                        onPress={() => chooseBookingRide(item)} style={({ pressed }) => [s.bookingServiceDetails, { opacity: pressed ? 0.65 : 1 }]}>
                                        <Text style={[s.bookingLinkText, { color: bookingColors.accent }]}>{formatIntercityServiceDetails(item)}</Text>
                                        <Text style={[s.bookingResultClock, s.trainClock, textStyle]}>
                                            {serviceTime(item.departureAt)} → {serviceTime(item.arrivalAt)}
                                        </Text>
                                        {!!details && <Text style={[s.note, { color: palette.sub }]}>{details}</Text>}
                                    </Pressable>
                                    <OfficialBookingAction inline dark={props.dark} appURL={TRAIN_BOOKING_APP_URL} webURL={TRAIN_BOOKING_URL}
                                        name="코레일" label="예매" accessibilityLabel={`${serviceTime(item.departureAt)} ${item.trainNumber ?? item.grade ?? "열차"} 코레일 예매`}
                                        hint="코레일에서 좌석을 확인합니다." allowWebFallback onOpen={() => chooseBookingRide(item)} />
                                </View>;
                            }
                            if (quickTrainRoute) return (
                                <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={label}
                                    accessibilityState={{ disabled: departed || arrivesLate }} disabled={departed || arrivesLate}
                                    onPress={() => {
                                        if (!bookingMode) return selectService(item);
                                        setBookingService(item);
                                        scroll.current?.scrollTo({ y: 0, animated: !reduceMotionEnabled });
                                    }}
                                    style={({ pressed }) => [s.trainService, { borderBottomColor: dividerColor,
                                        opacity: departed || arrivesLate ? 0.55 : pressed ? 0.65 : 1 }]}>
                                    <View style={s.heading}>
                                        <Text style={[s.subtitle, textStyle, s.trainClock]}>{serviceTimeRange(item)}</Text>
                                        <Text style={[s.note, { color: palette.sub }]}>
                                            {[item.grade, item.trainNumber && `${item.trainNumber}편`,
                                                departed ? "출발 시각 지남" : arrivesLate ? "일정 이후 도착" : undefined].filter(Boolean).join(" · ")}
                                        </Text>
                                    </View>
                                    {item.fare != null && <Text style={[s.body, textStyle]}>{item.fare.toLocaleString()}원</Text>}
                                    <Ionicons accessible={false} name="chevron-forward-outline" size={16} color={palette.sub} />
                                </Pressable>
                            );
                            return <View key={item.id} style={[s.service, { backgroundColor: palette.card }]}>
                                <Text style={[s.subtitle, textStyle]}>{serviceTimeRange(item)}</Text>
                                <Text style={[s.body, textStyle]}>{item.departureName} → {item.arrivalName}</Text>
                                <Text style={[s.body, textStyle]}>{[item.grade, item.trainNumber && `${item.trainNumber}편`, item.fare && `${item.fare.toLocaleString()}원`].filter(Boolean).join(" · ")}</Text>
                                {departed && <Text style={[s.note, { color: palette.sub }]}>예정 출발 시각 지남</Text>}
                                {arrivesLate && <Text style={[s.note, { color: palette.sub }]}>일정 시각 이후 도착</Text>}
                                <Text style={[s.note, { color: palette.sub }]}>시간표</Text>
                                {props.onSelect && button(label, () => selectService(item), false, departed || arrivesLate, item.id)}
                            </View>;
                        })}
                        {services.hasMore && button("다음 운행편 보기", () => findServices(services.page + 1))}
                        {services.fetchedAt && <Text style={[s.note, { color: palette.sub }]}>국토교통부 TAGO · {koreaServiceDate(new Date(services.fetchedAt))} 조회</Text>}
                    </Animated.View>}
                </> : <>
                    {kind === "TRAIN" && <>
                        <View style={s.cityField}>
                            <Text style={[s.fieldLabel, { color: palette.sub }]}>시·도</Text>
                            <Pressable testID="intercity-city-picker" accessibilityRole="button"
                                accessibilityLabel={city ? `시·도 선택, ${city.name}` : "시·도 선택"}
                                accessibilityState={{ expanded: cityPickerOpen, disabled: loading || !cities.length }}
                                disabled={loading || !cities.length}
                                onPress={() => { Keyboard.dismiss(); setCityPickerOpen(open => !open); }}
                                style={[s.citySelector, { backgroundColor: palette.card }]}>
                                <Text style={[s.body, s.heading, { color: city ? palette.text : palette.sub }]}>{city?.name ?? "지역 선택"}</Text>
                                <Ionicons accessible={false} name={cityPickerOpen ? "chevron-up-outline" : "chevron-down-outline"} size={18} color={palette.sub} />
                            </Pressable>
                            {cityPickerOpen && (
                                <ScrollView testID="intercity-city-list" style={[s.cities, { backgroundColor: palette.card }]} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                                    {cities.map((item, index) => (
                                        <Pressable key={item.code} accessibilityRole="button" accessibilityLabel={item.name} accessibilityState={{ selected: city?.code === item.code }}
                                            onPress={() => {
                                                if (city?.code !== item.code) {
                                                    invalidate();
                                                    setCity(item);
                                                    setStops(undefined);
                                                }
                                                setCityPickerOpen(false);
                                            }}
                                            style={[s.citySelector, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dividerColor }]}>
                                            <Text style={[s.body, s.heading, textStyle]}>{item.name}</Text>
                                            {city?.code === item.code && <Ionicons accessible={false} name="checkmark-outline" size={18} color={palette.text} />}
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            )}
                        </View>
                    </>}
                    <View style={[s.stationSearch, fontScale > 1.35 && s.stackedBuffers]}>
                        <TextInput accessibilityLabel="역 터미널 검색어" value={query} editable={!loading} placeholder="역 또는 터미널 이름" placeholderTextColor={palette.sub}
                            returnKeyType="search"
                            onSubmitEditing={() => {
                                if (kind === "TRAIN" ? city : query.trim().length >= 2) findStops();
                            }}
                            onChangeText={value => { invalidate(kind === "TRAIN" && !cities.length); setQuery(value); setStops(undefined); }}
                            style={[s.input, fontScale <= 1.35 && s.stationSearchInput, textStyle, { backgroundColor: palette.card }]} />
                        {button("검색", () => findStops(), true, kind === "TRAIN" ? !city : query.trim().length < 2, undefined, undefined, "역 터미널 검색")}
                    </View>
                    {!!error && <View style={s.errorRow}>
                        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[s.note, { color: palette.error }]}>{error}</Text>
                        {standardText ? (
                            <Pressable accessibilityRole="button" accessibilityLabel={retryStationLabel}
                                disabled={loading} accessibilityState={{ disabled: loading }}
                                onPress={retryStationLookup}
                                style={({ pressed }) => [s.button, s.stationRetry, {
                                    backgroundColor: props.dark ? "#203554" : "#E8F0FE",
                                    opacity: pressed ? 0.7 : 1,
                                }]}>
                                <Text style={[s.buttonText, { color: props.dark ? "#A7CAFF" : "#185ACC" }]}>다시 시도</Text>
                            </Pressable>
                        ) : button(retryStationLabel, retryStationLookup)}
                    </View>}
                    {stops?.items.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name} ${item.id}`} disabled={loading}
                        style={[s.service, { backgroundColor: palette.card }]} onPress={() => {
                            if (target) stationSearchDrafts.current[target] = { query: item.name, city };
                            invalidate(); if (target === "departure") setDeparture(item); else setArrival(item); setTarget(undefined); setServices(undefined);
                        }}>
                        <Text style={[s.subtitle, textStyle]}>{item.name}</Text><Text style={[s.note, { color: palette.sub }]}>{item.cityName} {item.id}</Text>
                    </Pressable>)}
                    {emptyStops && <Text style={[s.body, textStyle]}>{`일치하는 역·터미널이 없습니다.${stops?.hasMore ? " 다음 목록도 확인해 주세요." : ""}`}</Text>}
                    {stops?.hasMore && button("다음 역 터미널 보기", () => findStops(stops.page + 1))}
                </>}
                </Animated.View>
                {loading && target && <BrandedLoader size="button" accessibilityLabel="역·터미널 조회 중" />}
                {!target && !!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
                    style={[s.note, { color: palette.error }]}>{error}</Text>}
            </ScrollView>
            {!target && (selected || !quickTrainRoute) && <View style={[s.footer, { borderTopColor: dividerColor }]}>
                {selected
                    ? button("이 운행편으로 경로 연결", connect, true, !canConnect, undefined, loadingAction === "connect" ? "연결 중" : undefined)
                    : lookupAction}
            </View>}
          </View>
        </KeyboardAvoidingView>
    </Modal>;
}

const s = StyleSheet.create({
    screen: { flex: 1 },
    sheetContent: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
    header: { flexDirection: "row", alignItems: "center", gap: 8 },
    bookingHeader: { minHeight: 48, marginLeft: -8, gap: 4 },
    bookingTitle: { fontSize: 22, lineHeight: 28 },
    bookingContent: { paddingTop: 16 },
    bookingGroup: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, overflow: "hidden" },
    bookingStation: { minHeight: 68, paddingHorizontal: 16, paddingVertical: 12 },
    bookingStationName: { fontSize: 18, lineHeight: 24, fontWeight: "700" },
    bookingStationDivider: { height: StyleSheet.hairlineWidth, marginLeft: 48, marginRight: 16 },
    bookingDate: { minHeight: 60, paddingHorizontal: 16 },
    bookingDateText: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
    bookingPrimaryButton: { minHeight: 52, justifyContent: "center" },
    bookingPrimaryText: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
    bookingSelection: { gap: 8, marginTop: 12 },
    bookingSectionTitle: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
    bookingRide: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
    bookingTime: { fontSize: 19, lineHeight: 26, fontWeight: "700" },
    bookingRideActions: { alignItems: "center", justifyContent: "flex-end", flexDirection: "row", flexWrap: "wrap",
        gap: 12, marginHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth },
    bookingScheduleLink: { minHeight: 48, minWidth: 44, justifyContent: "center", flexGrow: 1 },
    bookingLinkText: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
    bookingResults: { gap: 4 },
    bookingResultHeader: { flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
    bookingResultTitle: { fontSize: 20, lineHeight: 28, fontWeight: "700" },
    bookingResultTime: { minHeight: 44, minWidth: 44, flexDirection: "row", alignItems: "center", gap: 6 },
    bookingResultsToolbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
    bookingHourPanel: { borderTopWidth: StyleSheet.hairlineWidth, padding: 8 },
    bookingHourGrid: { flexDirection: "row", flexWrap: "wrap" },
    bookingHour: { minHeight: 44, flexBasis: "16.66%", alignItems: "center", justifyContent: "center", borderRadius: 8 },
    bookingHourAll: { flexBasis: "100%", alignItems: "flex-start", paddingHorizontal: 12 },
    bookingGrade: { minWidth: 52, paddingHorizontal: 10 },
    bookingServiceRow: { minHeight: 86, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
    bookingServiceDetails: { flex: 1, minWidth: 0, paddingVertical: 10, gap: 2 },
    bookingResultClock: { fontSize: 20, lineHeight: 27, fontWeight: "700" },
    bookingEmpty: { marginTop: 12, alignItems: "center", padding: 20, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: 16 },
    bookingEmptyText: { textAlign: "center" },
    title: { fontSize: 18, lineHeight: 24, fontWeight: "700" }, subtitle: { fontSize: 17, lineHeight: 24, fontWeight: "600" }, body: { fontSize: 15, lineHeight: 22, fontWeight: "400" }, content: { gap: 12, paddingVertical: 16, paddingBottom: 40 },
    row: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 14 },
    kindButton: { minHeight: 44, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
    kindButtonText: { fontSize: 14, lineHeight: 20 },
    panel: { gap: 12 },
    trainGrades: { flexDirection: "row" },
    trainGrade: { minHeight: 44, minWidth: 60, alignItems: "center", justifyContent: "center", borderBottomWidth: 2 },
    trainService: { minHeight: 64, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth,
        flexDirection: "row", alignItems: "center", gap: 8 },
    trainClock: { fontVariant: ["tabular-nums"] },
    bookingSummary: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
    pointGroup: { borderRadius: 12, overflow: "hidden" },
    pointField: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
    pointValue: { flex: 1, minWidth: 0 },
    cityField: { gap: 6 },
    citySelector: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
    stationSearch: { flexDirection: "row", gap: 8 },
    stationSearchInput: { flex: 1, minWidth: 0 },
    dateInput: { flex: 1, minWidth: 0, minHeight: 32, paddingVertical: 0, fontSize: 15 },
    datePickerPanel: { borderTopWidth: StyleSheet.hairlineWidth, padding: 8 },
    datePickerActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
    fieldLabel: { fontSize: 12, lineHeight: 18, fontWeight: "500" }, kindOption: { flex: 1 }, button: { minHeight: 48, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 13, borderRadius: 12 },
    primaryButton: { flexDirection: "row", alignItems: "center", gap: 8 },
    buttonText: { fontSize: 15, lineHeight: 22, fontWeight: "600" }, input: { minHeight: 52, borderRadius: 12, padding: 14, fontSize: 16, lineHeight: 24 },
    navigationButton: { width: 44, minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    scroll: { flex: 1 },
    heading: { flex: 1, minWidth: 0 },
    buffers: { flexDirection: "row", gap: 12 },
    stackedBuffers: { flexDirection: "column" },
    confirmPoint: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 },
    keyboardDone: { minHeight: 44, alignSelf: "flex-end", justifyContent: "center", paddingHorizontal: 8 },
    errorRow: { gap: 8 },
    stationRetry: { alignItems: "center" },
    footer: { paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
    note: { fontSize: 13, lineHeight: 20 }, service: { borderRadius: 12, padding: 14, gap: 5 }, cities: { maxHeight: 180, borderRadius: 12 },
});
