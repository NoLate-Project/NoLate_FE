import {
    applyQuickScheduleNotificationSettings,
    applyQuickScheduleRouteResult,
    buildQuickSchedulePayload,
    buildQuickScheduleReliabilityFeedback,
    buildQuickSchedulePreviewDraft,
    confirmQuickScheduleGlobalReview,
    getQuickScheduleBlockingReviewField,
    isQuickScheduleRouteReady,
    isValidQuickScheduleDate,
    isValidQuickScheduleTime,
    quickScheduleDateFromDraftTime,
    updateQuickSchedulePreviewDraft,
    type QuickSchedulePreviewDraft,
} from "../src/modules/schedule/quickScheduleDraft";
import type { RouteInfo } from "../src/modules/schedule/routeInfo";
import type { ScheduleParseResult } from "../src/modules/schedule/types";
import { buildPlainScheduleDetailPresentation } from "../src/modules/schedule/plainScheduleDetailPresentation";
import { getQuickSchedulePreviewValue } from "../src/modules/schedule/components/form/quickSchedulePresentation";

const category = { id: "1", title: "업무", color: "#f00" };
const origin = { name: "집", lat: 37.501, lng: 127.001 };
const destination = { name: "서울역", lat: 37.555, lng: 126.97 };

function parseResult(
    overrides: Partial<ScheduleParseResult> = {}
): ScheduleParseResult {
    return {
        originSource: "REQUIRED",
        originRequired: false,
        parseSource: "RULE",
        aiAttempted: false,
        needsReview: false,
        warnings: [],
        missingFields: [],
        confidence: {
            overall: 0.97,
            level: "HIGH",
            fields: { date: 0.98, time: 0.98, destination: 0.94 },
            reasons: [],
        },
        ...overrides,
    };
}

function routeInfo(overrides: Partial<RouteInfo> = {}): RouteInfo {
    return {
        id: "route-1",
        originName: "집",
        destinationName: "서울역",
        totalDurationMinutes: 30,
        departureTime: "2026-07-17T10:30:00.000Z",
        arrivalTime: "2026-07-17T11:00:00.000Z",
        timeBasis: "estimated",
        steps: [{
            id: "bus-1",
            type: "BUS",
            title: "버스 이동",
            coordinates: [
                { latitude: origin.lat!, longitude: origin.lng! },
                { latitude: destination.lat!, longitude: destination.lng! },
            ],
        }],
        ...overrides,
    };
}

function completeDraft(
    overrides: Partial<QuickSchedulePreviewDraft> = {}
): QuickSchedulePreviewDraft {
    return {
        title: "회의",
        date: "2026-07-17",
        time: "20:00",
        durationMinutes: 60,
        hasExplicitEndTime: false,
        location: "서울역",
        origin,
        destination,
        travelMode: "TRANSIT",
        travelMinutes: 30,
        route: { routeInfo: routeInfo() },
        departAt: "2026-07-17T10:30:00.000Z",
        notificationLeadMinutes: 30,
        alertMode: "STANDARD",
        memo: "메모 없음",
        badges: {},
        parsed: parseResult(),
        ...overrides,
    };
}

describe("quick schedule draft", () => {
    test("장소 없는 업무 일정은 제목을 보존하고 경로·출발 알림 없이 저장한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "위클리 리포트 준비", date: "2026-12-09", time: "15:00",
            startAt: "2026-12-09T06:00:00Z", needsReview: true,
            missingFields: ["destination", "origin"], destination: undefined,
        }), "수요일 오후 3시 위클리 리포트 준비", "2026-12-04");
        expect(draft.title).toBe("위클리 리포트 준비");
        expect(draft.badges.location).toBeUndefined();
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
        const payload = buildQuickSchedulePayload(draft, category);
        expect(payload.destination).toBeUndefined();
        expect(payload.locationName).toBeUndefined();
        expect(payload.route).toBeUndefined();
        expect(payload.departAt).toBeUndefined();
        expect(payload.notificationEnabled).toBe(false);
        expect(payload.startAt).toBe("2026-12-09T06:00:00.000Z");
    });

    test("장소가 있는 업무 일정은 장소를 유지하고 실제 장소 충돌은 확인한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "위클리 리포트 준비", date: "2026-12-09", time: "15:00",
            destination: { name: "회사" },
        }), "수요일 오후 3시 회사에서 위클리 리포트 준비", "2026-12-04");
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
        expect(buildQuickSchedulePayload(draft, category).destination?.name).toBe("회사");
        const ambiguous = buildQuickSchedulePreviewDraft(parseResult({
            title: "미팅", date: "2026-12-09", time: "15:00", destination,
            needsReview: true, warnings: ["장소 후보를 확인해 주세요."],
        }), "수요일 미팅", "2026-12-04");
        expect(getQuickScheduleBlockingReviewField(ambiguous)).toBe("location");
    });
    test("공유한 오후 5시는 UTC 저장과 상세 표시를 거쳐도 오후 5시로 유지된다", () => {
        const source = "예약자: 테스트가\n날짜: 26.11.28\n시간: 오후 5시\n연락처: 010 0000 0001";
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "테스트가 본식 촬영",
            date: "2026-11-28",
            time: "17:00",
            startAt: "2026-11-28T08:00:00Z",
            notes: source,
            destination,
        }), source, "2026-11-26");
        expect(draft.date).toBe("2026-11-28");
        expect(draft.time).toBe("17:00");
        const payload = buildQuickSchedulePayload(draft, category);
        expect(payload.startAt).toBe("2026-11-28T08:00:00.000Z");
        expect(payload.notes).toBe(source);
        expect(buildPlainScheduleDetailPresentation({ id: "shared-reservation", ...payload }).timeRangeLabel)
            .toBe("오후 5:00");
    });
    test("제목이 없으면 도착시간과 장소 순서로 기본 제목을 만든다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            date: "2026-08-07",
            time: "15:00",
            destination,
        }), "금요일 오후 3시 서울역", "2026-08-01");

        expect(draft.title).toBe("15:00 서울역");
    });

    test("분석 결과에 제목값이 있으면 기본 제목보다 우선한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "팀 주간회의",
            date: "2026-08-07",
            time: "15:00",
            destination,
        }), "금요일 오후 3시 서울역 팀 주간회의", "2026-08-01");

        expect(draft.title).toBe("팀 주간회의");
    });

    test("시간과 장소만 조합한 제목은 반복 표시하지 않고 직접 지정한 제목은 유지한다", () => {
        const parsed = parseResult({
            title: "15:00 서울역",
            date: "2026-08-07",
            time: "15:00",
            destination,
        });
        const source = "금요일 오후 3시 서울역";
        const draft = buildQuickSchedulePreviewDraft(
            { ...parsed, titleDerivedFromTimeOrPlace: true }, source, "2026-08-01",
        );

        expect(draft).toMatchObject({ title: "새 일정", time: "15:00", location: "서울역" });
        expect(buildQuickSchedulePreviewDraft(
            { ...parsed, titleDerivedFromTimeOrPlace: false }, source, "2026-08-01",
        ).title).toBe("15:00 서울역");
    });

    test("완전한 분석 결과는 바로 검토 가능한 초안이 된다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "저녁 약속",
            startAt: "2026-07-17T20:00:00+09:00",
            origin,
            destination,
            travelMode: "TRANSIT",
            travelMinutes: 30,
            route: { routeInfo: routeInfo() },
        }), "금요일 저녁 약속", "2026-07-17");

        expect(draft.title).toBe("저녁 약속");
        expect(draft.location).toBe("서울역");
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
    });

    test("파서의 ALARM 모드를 초안과 저장 payload까지 보존한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "저녁 약속",
            startAt: "2026-07-17T20:00:00+09:00",
            origin,
            destination,
            travelMode: "TRANSIT",
            travelMinutes: 30,
            route: { routeInfo: routeInfo() },
            notificationEnabled: true,
            notificationLeadMinutes: 30,
            alertMode: "ALARM",
        }), "금요일 저녁 약속", "2026-07-17");

        expect(draft.alertMode).toBe("ALARM");
        expect(buildQuickSchedulePayload(draft, category).alertMode).toBe("ALARM");
    });

    test("파서의 누락되거나 잘못된 알림 모드는 STANDARD로 정규화한다", () => {
        const missing = buildQuickSchedulePreviewDraft(
            parseResult(),
            "저녁 약속",
            "2026-07-17"
        );
        const invalid = buildQuickSchedulePreviewDraft(
            {
                ...parseResult(),
                alertMode: "LOUD",
            } as unknown as ScheduleParseResult,
            "저녁 약속",
            "2026-07-17"
        );

        expect(missing.alertMode).toBe("STANDARD");
        expect(invalid.alertMode).toBe("STANDARD");
    });

    test("알림 시간과 방식을 하나의 초안 변경으로 적용한다", () => {
        const draft = completeDraft({ badges: { notification: "알림 미설정" } });
        const next = applyQuickScheduleNotificationSettings(draft, {
            leadMinutes: 10,
            alertMode: "ALARM",
        });

        expect(next).toEqual(expect.objectContaining({
            notificationLeadMinutes: 10,
            alertMode: "ALARM",
            badges: {},
            parsed: expect.objectContaining({
                notificationEnabled: true,
                notificationLeadMinutes: 10,
                alertMode: "ALARM",
            }),
        }));
        expect(draft).toEqual(expect.objectContaining({
            notificationLeadMinutes: 30,
            alertMode: "STANDARD",
            badges: { notification: "알림 미설정" },
        }));
    });

    test("알림 OFF 적용 뒤 경로를 다시 적용해도 파서 fallback이 알림을 되살리지 않는다", () => {
        const draft = completeDraft({
            alertMode: "ALARM",
            parsed: parseResult({
                notificationEnabled: true,
                notificationLeadMinutes: 30,
                alertMode: "ALARM",
            }),
        });
        const disabled = applyQuickScheduleNotificationSettings(draft, {
            leadMinutes: undefined,
            alertMode: "ALARM",
        });
        const routeApplied = applyQuickScheduleRouteResult(disabled, {
            origin,
            destination,
            travelMode: "TRANSIT",
            travelMinutes: 30,
            departureAt: routeInfo().departureTime,
            route: { routeInfo: routeInfo() },
        });

        expect(routeApplied.notificationLeadMinutes).toBeUndefined();
        expect(routeApplied.alertMode).toBe("ALARM");
        expect(routeApplied.parsed?.notificationEnabled).toBe(false);
        expect(buildQuickSchedulePayload(routeApplied, category)).toEqual(
            expect.objectContaining({
                notificationEnabled: false,
                alertMode: "STANDARD",
            })
        );
    });

    test("날짜 누락을 선택일로 조용히 확정하지 않는다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "저녁 약속",
            time: "19:00",
        }), "저녁 약속", "2026-07-20");

        expect(draft.date).toBe("2026-07-20");
        expect(draft.badges.date).toBe("날짜 미확정");
        expect(getQuickScheduleBlockingReviewField(draft)).toBe("date");
    });

    test("시간 누락은 선택기 초기값만 유지하고 확인 전 저장을 막는다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "저녁 약속",
            date: "2026-07-20",
        }), "저녁 약속", "2026-07-17");

        expect(draft.time).toBe("19:00");
        expect(draft.badges.time).toBe("시간 미확정");
        expect(getQuickScheduleBlockingReviewField(draft)).toBe("time");
        expect(getQuickSchedulePreviewValue(draft, "time")).toBe("시간 선택");
        expect(getQuickSchedulePreviewValue(draft, "time", true)).toBe("시간 선택");

        const chosen = updateQuickSchedulePreviewDraft(draft, "time", "15:00");
        expect(getQuickSchedulePreviewValue(chosen, "time")).toBe("오후 3:00");
        expect(getQuickScheduleBlockingReviewField(chosen)).toBeNull();
    });

    test("오전·오후 모호성 경고를 시간 확인으로 분류한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            date: "2026-07-20",
            time: "07:00",
            needsReview: true,
            warnings: ["오전/오후를 확인해 주세요"],
        }), "7시 약속", "2026-07-17");

        expect(draft.badges.time).toBe("시간 확인 필요");
        expect(getQuickScheduleBlockingReviewField(draft)).toBe("time");
    });

    test("90% 미만 내부 점수만으로 필드 확인을 강제하지 않는다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "서울역 회의",
            date: "2026-07-20",
            time: "15:00",
            destination,
            confidence: {
                overall: 0.86,
                level: "MEDIUM",
                fields: { date: 0.98, time: 0.86, destination: 0.82 },
                reasons: ["음성 인식 결과를 확인해 주세요."],
            },
        }), "월요일 오후 3시 서울역 회의", "2026-07-17");

        expect(draft.badges.time).toBeUndefined();
        expect(draft.badges.location).toBeUndefined();
        expect(draft.parsed?.confidence).toEqual(expect.objectContaining({
            overall: 0.86,
            level: "MEDIUM",
        }));
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
    });

    test("신뢰도 계약이 없는 구버전 응답도 유효한 일정 필드를 그대로 사용한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "서울역 회의",
            date: "2026-07-20",
            time: "15:00",
            destination,
            confidence: undefined,
        }), "월요일 오후 3시 서울역 회의", "2026-07-17");

        expect(draft.badges.date).toBeUndefined();
        expect(draft.badges.time).toBeUndefined();
        expect(draft.badges.location).toBeUndefined();
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
    });

    test("구버전의 전 필드 0점 응답은 내부 점수만 버리고 일정은 유지한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "강남역",
            date: "2026-08-04",
            time: "21:09",
            destination: { name: "강남역" },
            confidence: {
                overall: 0,
                level: "REVIEW",
                recognition: 0,
                fields: { date: 0, time: 0, destination: 0 },
                reasons: ["점수 미제공"],
            },
        }), "1시간 뒤에 강남역", "2026-08-04");

        expect(draft.parsed?.confidence).toBeUndefined();
        expect(draft.location).toBe("강남역");
        expect(draft.badges.date).toBeUndefined();
        expect(draft.badges.time).toBeUndefined();
        expect(draft.badges.location).toBeUndefined();
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
    });

    test("범위를 벗어난 내부 점수는 버리되 유효한 일정 필드를 막지 않는다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            date: "2026-07-20",
            time: "15:00",
            destination,
            confidence: {
                overall: 1.2,
                level: "HIGH",
                fields: { date: 0.98, time: 0.98, destination: 0.94 },
                reasons: [],
            },
        }), "월요일 오후 3시 서울역 회의", "2026-07-17");

        expect(draft.parsed?.confidence).toBeUndefined();
        expect(draft.badges.date).toBeUndefined();
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
    });

    test("필드로 특정할 수 없는 서버 검토 요청은 전체 내용 확인을 요구한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "서울역 회의",
            date: "2026-07-20",
            time: "15:00",
            destination,
            needsReview: true,
            warnings: ["분석 결과 전체를 원문과 비교해 주세요."],
        }), "월요일 오후 3시 서울역 회의", "2026-07-17");

        expect(getQuickScheduleBlockingReviewField(draft)).toBe("review");
        expect(
            getQuickScheduleBlockingReviewField(confirmQuickScheduleGlobalReview(draft))
        ).toBeNull();
    });

    test("장소가 추출됐으면 내부 장소 점수만으로 확인을 요구하지 않는다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "회의",
            date: "2026-07-20",
            time: "15:00",
            destination,
            confidence: {
                overall: 0.91,
                level: "HIGH",
                recognition: 0.97,
                fields: { date: 0.98, time: 0.98, destination: 0.89 },
                reasons: [],
            },
        }), "월요일 오후 3시 서울역 회의", "2026-07-17");

        expect(draft.badges.location).toBeUndefined();
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
    });

    test("존재하지 않는 날짜와 24시는 유효하지 않다", () => {
        expect(isValidQuickScheduleDate("2026-02-30")).toBe(false);
        expect(isValidQuickScheduleDate("2026-02-28")).toBe(true);
        expect(isValidQuickScheduleTime("24:00")).toBe(false);
        expect(isValidQuickScheduleTime("23:59")).toBe(true);

        const draft = buildQuickSchedulePreviewDraft(parseResult({
            startAt: "2026-02-30T24:00:00+09:00",
            date: "2026-02-30",
            time: "24:00",
        }), "잘못된 일정", "2026-02-28");
        expect(draft.date).toBe("2026-02-28");
        expect(getQuickScheduleBlockingReviewField(draft)).toBe("date");
    });

    test("명시적인 종료 시각과 일정 길이를 저장 payload까지 보존한다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "두 시간 회의",
            startAt: "2026-07-17T15:00:00+09:00",
            endAt: "2026-07-17T17:00:00+09:00",
            hasExplicitEndTime: true,
        }), "3시부터 5시 회의", "2026-07-17");
        const confirmed = updateQuickSchedulePreviewDraft(
            updateQuickSchedulePreviewDraft(draft, "date", draft.date),
            "time",
            draft.time
        );
        const payload = buildQuickSchedulePayload(confirmed, category);

        expect(draft.hasExplicitEndTime).toBe(true);
        expect(draft.durationMinutes).toBe(120);
        expect(payload.hasEndTime).toBe(true);
        expect(new Date(payload.endAt).getTime() - new Date(payload.startAt).getTime())
            .toBe(120 * 60_000);
    });

    test("구버전 parse 응답의 endAt을 명시적 종료 시각으로 오인하지 않는다", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "약속",
            startAt: "2026-07-17T15:00:00+09:00",
            // 구버전 서버는 기본 지속 시간으로 계산한 endAt만 반환했다.
            endAt: "2026-07-17T17:00:00+09:00",
        }), "3시 약속", "2026-07-17");
        const payload = buildQuickSchedulePayload(draft, category);

        expect(draft.hasExplicitEndTime).toBe(false);
        expect(draft.durationMinutes).toBe(60);
        expect(payload.hasEndTime).toBe(false);
        expect(new Date(payload.endAt).getTime() - new Date(payload.startAt).getTime())
            .toBe(60 * 60_000);
    });

    test("날짜 확인만 한 경우 기존 경로를 지우지 않는다", () => {
        const draft = completeDraft({ badges: { date: "날짜 확인 필요" } });
        const next = updateQuickSchedulePreviewDraft(draft, "date", draft.date);

        expect(next.badges.date).toBeUndefined();
        expect(next.route).toBe(draft.route);
        expect(next.departAt).toBe(draft.departAt);
    });

    test("경로 설정 후 날짜나 시간을 바꿔도 선택 경로를 새 도착 시각에 맞춰 보존한다", () => {
        const dateChanged = updateQuickSchedulePreviewDraft(
            completeDraft({ alertMode: "ALARM" }),
            "date",
            "2026-07-18"
        );
        const timeChanged = updateQuickSchedulePreviewDraft(
            completeDraft({ alertMode: "ALARM" }),
            "time",
            "21:00"
        );

        for (const next of [dateChanged, timeChanged]) {
            expect(next.route).toBeDefined();
            expect(next.travelMinutes).toBe(30);
            expect(next.departAt).toBeDefined();
            expect(next.notificationLeadMinutes).toBe(30);
            expect(next.alertMode).toBe("ALARM");
            expect(next.badges.notification).toBeUndefined();
            expect(isQuickScheduleRouteReady(next)).toBe(true);

            const nextRouteInfo = (next.route as { routeInfo: RouteInfo }).routeInfo;
            const nextArrivalAt = quickScheduleDateFromDraftTime(next.date, next.time);
            expect(nextRouteInfo.arrivalTime).toBe(nextArrivalAt.toISOString());
            expect(nextRouteInfo.departureTime).toBe(next.departAt);
            expect(nextRouteInfo.timeBasis).toBe("estimated");

            const payload = buildQuickSchedulePayload(next, category);
            expect(payload.travelMode).toBe("TRANSIT");
            expect(payload.travelMinutes).toBe(30);
            expect(payload.route).toEqual(next.route);
            expect(payload.alertMode).toBe("ALARM");
        }
    });

    test("유효하지 않은 일정 시각으로 바꾸면 과거 경로를 저장하지 않는다", () => {
        const next = updateQuickSchedulePreviewDraft(
            completeDraft({ alertMode: "ALARM" }),
            "time",
            "24:00"
        );

        expect(next.route).toBeUndefined();
        expect(next.travelMinutes).toBeUndefined();
        expect(next.departAt).toBeUndefined();
        expect(next.notificationLeadMinutes).toBeUndefined();
        expect(next.alertMode).toBe("ALARM");
        expect(next.badges.notification).toBe("경로 다시 확인");
    });

    test("목적지를 비우면 기존 경로를 지우고 장소 없이 저장할 수 있다", () => {
        const next = updateQuickSchedulePreviewDraft(
            completeDraft({ alertMode: "ALARM" }),
            "location",
            "  "
        );

        expect(next.location).toBe("장소 미정");
        expect(next.badges.location).toBeUndefined();
        expect(getQuickScheduleBlockingReviewField(next)).toBeNull();
        expect(next.route).toBeUndefined();
        expect(next.departAt).toBeUndefined();
        expect(next.alertMode).toBe("ALARM");
        expect(buildQuickSchedulePayload(next, category).notificationEnabled).toBe(false);
    });

    test("좌표와 양수 소요시간이 없는 이름-only 경로는 알림 경로가 아니다", () => {
        const draft = completeDraft({
            origin: { name: "집" },
            destination: { name: "서울역" },
            travelMinutes: 30,
            route: undefined,
            alertMode: "ALARM",
        });

        expect(isQuickScheduleRouteReady(draft)).toBe(false);
        const payload = buildQuickSchedulePayload(draft, category);
        expect(payload.notificationEnabled).toBe(false);
        expect(payload.alertMode).toBe("STANDARD");
        expect(payload.route).toBeUndefined();
        expect(payload.departAt).toBeUndefined();

        expect(isQuickScheduleRouteReady(completeDraft({
            route: { id: "incomplete", mode: "TRANSIT", minutes: 30 },
        }))).toBe(false);
    });

    test("완전한 경로 결과는 초안에 적용되고 알림을 선택할 수 있다", () => {
        const initial = completeDraft({
            origin: undefined,
            destination: { name: "서울역" },
            route: undefined,
            travelMinutes: undefined,
            departAt: undefined,
            notificationLeadMinutes: undefined,
            alertMode: "ALARM",
            badges: { notification: "경로 설정 필요" },
        });
        const next = applyQuickScheduleRouteResult(initial, {
            origin,
            destination,
            travelMode: "TRANSIT",
            travelMinutes: 30,
            departureAt: "2026-07-17T10:30:00.000Z",
            route: { routeInfo: routeInfo() },
        });

        expect(isQuickScheduleRouteReady(next)).toBe(true);
        expect(next.departAt).toBe("2026-07-17T10:30:00.000Z");
        expect(next.alertMode).toBe("ALARM");
        expect(next.badges.notification).toBe("알림 미설정");
    });

    test("경로가 없어도 일정은 저장하고 경로 알림만 끈다", () => {
        const draft = completeDraft({
            origin: undefined,
            route: undefined,
            travelMinutes: undefined,
            departAt: undefined,
            notificationLeadMinutes: 30,
            alertMode: "ALARM",
        });
        const payload = buildQuickSchedulePayload(draft, category);

        expect(payload.title).toBe("회의");
        expect(payload.destination).toEqual(destination);
        expect(payload.notificationEnabled).toBe(false);
        expect(payload.notificationLeadMinutes).toBeUndefined();
        expect(payload.alertMode).toBe("STANDARD");
    });

    test("경로 없는 빠른 일정의 일반 알림은 출발 알림과 독립적으로 저장한다", () => {
        const draft = completeDraft({ route: undefined, travelMinutes: undefined, departAt: undefined, startReminderLead: 0 });
        const payload = buildQuickSchedulePayload(draft, category);
        expect(payload.startReminder).toEqual({ enabled: true, leadMinutes: 0 });
        expect(payload.notificationEnabled).toBe(false);
        expect(buildQuickSchedulePayload({ ...draft, badges: { time: "시간 미확정" } }, category).startReminder?.enabled).toBe(false);
    });

    test("경로 준비가 끝난 경우에만 route와 출발 알림을 저장한다", () => {
        const payload = buildQuickSchedulePayload(
            completeDraft({ alertMode: "ALARM" }),
            category
        );

        expect(payload.route).toEqual({ routeInfo: routeInfo() });
        expect(payload.departAt).toBe("2026-07-17T10:30:00.000Z");
        expect(payload.notificationEnabled).toBe(true);
        expect(payload.notificationLeadMinutes).toBe(30);
        expect(payload.alertMode).toBe("ALARM");
    });

    test("top-level 출발 시각이 없으면 검증된 routeInfo 시각을 단일 소스로 사용한다", () => {
        const payload = buildQuickSchedulePayload(
            completeDraft({ departAt: undefined }),
            category
        );

        expect(payload.departAt).toBe(routeInfo().departureTime);
    });
});

describe("빠른 일정 신뢰도 피드백", () => {
    test("모델 점수는 바꾸지 않고 사용자 확인과 수정을 별도 신호로 만든다", () => {
        const parsed = parseResult({
            analysisId: "analysis-1",
            startAt: "2026-07-17T11:00:00.000Z",
            destination,
            confidence: {
                overall: 0.86,
                level: "MEDIUM",
                fields: { date: 0.86, time: 0.86, destination: 0.86 },
                reasons: [],
            },
        });
        let draft = buildQuickSchedulePreviewDraft(parsed, "회의", "2026-07-17");
        draft = updateQuickSchedulePreviewDraft(draft, "date", draft.date);
        draft = updateQuickSchedulePreviewDraft(draft, "time", "20:30");
        draft = updateQuickSchedulePreviewDraft(draft, "location", "용산역");

        expect(buildQuickScheduleReliabilityFeedback(draft, "SAVED")).toEqual({
            analysisId: "analysis-1",
            outcome: "SAVED",
            date: "USER_CONFIRMED",
            time: "USER_CORRECTED",
            destination: "USER_CORRECTED",
            globalConfirmed: false,
        });
        expect(draft.parsed?.confidence?.overall).toBe(0.86);
    });

    test("분석 ID가 없는 구버전 응답은 피드백을 만들지 않는다", () => {
        expect(buildQuickScheduleReliabilityFeedback(completeDraft(), "CANCELLED")).toBeNull();
    });
});

describe("structured parser field evidence", () => {
    const confirmed = { status: "CONFIRMED" as const, source: "RULE" as const, evidence: [], reasonCodes: [] };
    const absent = { status: "ABSENT" as const, source: "NONE" as const, evidence: [], reasonCodes: ["NOT_MENTIONED"] };
    const review = { status: "NEEDS_REVIEW" as const, source: "RULE" as const, evidence: [], reasonCodes: ["SELF_CORRECTION"] };
    const fields = { title: confirmed, date: confirmed, time: confirmed, destination: absent };

    it.each([undefined, { name: "회사" }])("saves a confirmed activity with optional place %p", (place) => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "위클리 리포트 준비", date: "2026-12-09", time: "15:00", destination: place,
            fieldEvidence: { ...fields, destination: place ? confirmed : absent },
        }), "수요일 오후 3시 위클리 리포트 준비", "2026-12-05");
        expect(getQuickScheduleBlockingReviewField(draft)).toBeNull();
        const payload = buildQuickSchedulePayload(draft, category);
        expect(payload.title).toBe("위클리 리포트 준비");
        expect(payload.destination?.name).toBe(place?.name);
        expect(payload.notificationEnabled).toBe(false);
    });

    it.each(["date", "time"] as const)("requires only the corrected %s despite a generic legacy warning", (field) => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "보고서 작성", date: "2026-12-10", time: "20:00", needsReview: true,
            warnings: ["정정 표현을 감지해 뒤의 날짜와 시간으로 해석했습니다. 확인이 필요합니다."],
            fieldEvidence: { ...fields, [field]: review },
        }), "목요일 오후 8시 보고서 작성", "2026-12-05");
        expect(getQuickScheduleBlockingReviewField(draft)).toBe(field);
        expect(draft.badges[field === "date" ? "time" : "date"]).toBeUndefined();
        const verified = updateQuickSchedulePreviewDraft(draft, field, draft[field]);
        expect(getQuickScheduleBlockingReviewField(verified)).toBeNull();
        expect(buildQuickSchedulePayload(verified, category).destination).toBeUndefined();
    });

    it("keeps an unresolved place distinct from an unmentioned place", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            title: "보고서 작성", date: "2026-12-09", time: "15:00", needsReview: true,
            fieldEvidence: { ...fields, destination: { ...review, source: "NONE", reasonCodes: ["UNRESOLVED_PLACE"] } },
        }), "수요일 오후 3시 모노룸에서 보고서 작성", "2026-12-05");
        expect(getQuickScheduleBlockingReviewField(draft)).toBe("location");
        const cleared = updateQuickSchedulePreviewDraft(draft, "location", "");
        expect(getQuickScheduleBlockingReviewField(cleared)).toBeNull();
        expect(buildQuickSchedulePayload(cleared, category).destination).toBeUndefined();
    });

    it("never treats an absent required clock as confirmed even if a legacy startAt exists", () => {
        const draft = buildQuickSchedulePreviewDraft(parseResult({
            date: "2026-12-09", startAt: "2026-12-09T06:00:00Z", fieldEvidence: { ...fields, time: absent },
        }), "수요일 보고서 작성", "2026-12-05");
        expect(getQuickScheduleBlockingReviewField(draft)).toBe("time");
    });
});
