#!/usr/bin/env python3
"""Drive the installed app on the explicitly approved ETA E2E simulator."""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import subprocess
import time
import urllib.request
from eta_fixture_scope import DATED_TIMETABLE_API_BASES, INCIDENT_API_BASE, PRIVATE_API_BASE, QUOTA_ALTERNATE_API_BASE, REAL_ALTERNATE_API_BASE, require_memory_fixture_api
from eta_timetable_preview import preview_exclusion
from eta_diagnostic_warning import diagnostic_warning
from eta_planned_route_evidence import _duration, accepted_departure_plan, accepted_ride_labels, first_ride_intervals, transfer_ride_labels, qualifying_planned_observation, verified_timetable_plan
from eta_observed_service import selected_train_number
from eta_mixed_postdeparture import deferred_rail_bus_plan, qualifying_mixed_observation
from eta_pinned_app import DERIVED_DATA, pinned_xctestrun

def set_real_ride_intervals(expected, route):
    if intervals := first_ride_intervals(route):
        expected['TEST_RUNNER_E2E_REAL_FIRST_WAIT'] = intervals['wait']
        expected['TEST_RUNNER_E2E_REAL_FIRST_RIDE'] = intervals['ride']
    if transfers := transfer_ride_labels(route):
        expected['TEST_RUNNER_E2E_REAL_TRANSFER_INTERVALS'] = json.dumps(transfers, ensure_ascii=False)

APPROVED_DEVICE = '9EFFB87E-1E6D-4C2B-A81C-2D38CCF6EC69'
APPROVED_DEVICE_NAME = 'NoLate XCUITest 20261003'
METHODS = ('testInspectEtaJourney', 'testInspectStartDatePicker', 'testInspectExistingEtaEdit', 'testPrepareExistingEtaRouteSearch', 'testInspectTransferRouteCandidates', 'testPrepareTransferEtaEdit', 'testCommitTransferEtaEdit', 'testPrepareEtaJourney', 'testCommitPreparedEtaJourney', 'testVerifySavedEtaJourney', 'testInspectOdsayRefreshFromSavedTransfer', 'testRestartDedicatedEtaApp', 'testLoginDedicatedEtaAccount')
SAVE_METHODS = ('testCommitPreparedEtaJourney', 'testCommitTransferEtaEdit')
METHODS += ('testRetryOdsaySearch', 'testVerifyOdsayQuotaFailure')
METHODS += ('testPrepareTmapTransferSearch', 'testVerifyTmapFallbackPresentation')
METHODS += ('testInspectFutureRouteTimeline', 'testVerifyFutureRouteTimelineConsistency')
METHODS += ('testReturnFromTransferTimeline',)
METHODS += ('testReopenTransferEditor',)
METHODS += ('testVerifyUnverifiedTransferPresentation',)
METHODS += ('testPrepareTimetableEtaReschedule', 'testVerifyTimetableEtaPresentation')
METHODS += ('testVerifyCurrentTimetableEtaPresentation',)
METHODS += ('testVerifyIsolatedEtaFixture',)
METHODS += ('testVerifyIsolatedCalendarDepartureSummary',)
METHODS += ('testSaveIsolatedEtaTarget',)
METHODS += ('testDismissPrivateSharingDisabledNotice',)
METHODS += ('testCreateIsolatedEtaJourney',)
METHODS += ('testPrepareNaverComparisonJourney', 'testCommitNaverComparisonJourney')
METHODS += ('testRescheduleNaverComparisonJourney',)
METHODS += ('testReopenNaverComparisonJourney',)
METHODS += ('testVerifyAcceptedRealEtaComparison',)
METHODS += ('testVerifyRealEtaDiagnostic',)
METHODS += ('testVerifyRealLateEtaComparison',)
METHODS += ('testVerifyProtectedRealEtaDiagnostic',)
METHODS += ('testVerifyIsolatedRealProviderEta',)
PLANNED_REAL_METHODS = ('testVerifyIsolatedRealProviderPlannedArrival', 'testVerifyIsolatedRealProviderPlannedFallback',
                        'testVerifyIsolatedRealProviderPlannedTimingFailure')
METHODS += PLANNED_REAL_METHODS
METHODS += ('testVerifyIsolatedRealProviderDiagnostic',)
METHODS += ('testVerifyIsolatedOdsayTimetableSelection',)
METHODS += ('testVerifyIsolatedRealProviderObservationExpiry',)
METHODS += ('testVerifyIsolatedQuotaEta',)
SAVE_METHODS += ('testCommitNaverComparisonJourney',)
SAVE_METHODS += ('testRescheduleNaverComparisonJourney',)
METHODS += ('testVerifyNaturalEtaFixture',)
METHODS += ('testSaveUnlocatedDestinationRoute',)
METHODS += ('testVerifyUnlocatedDestinationRouteReopened',)
METHODS += ('testVerifyIncidentCalendarDeparture',)
METHODS += ('testVerifyIncidentStationBoard',)
METHODS += ('testVerifyIsolatedBusArrivalReplay',)
METHODS += ('testInspectIsolatedNativeAlarm', 'testObserveIsolatedNativeAlarmDelivery', 'testVerifyIsolatedNativeAlarmState')
SAVE_METHODS += ('testSaveIsolatedEtaTarget',)
SAVE_METHODS += ('testCreateIsolatedEtaJourney',)
SAVE_METHODS += ('testSaveUnlocatedDestinationRoute',)

parser = argparse.ArgumentParser()
parser.add_argument('--device', required=True)
parser.add_argument('--prebuilt-xctestrun', type=Path, help='Run a current build of the dedicated simulator test bundle')
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--only', choices=METHODS, required=True)
parser.add_argument('--title', required=True)
parser.add_argument('--target-arrival', required=True, help='Timezone-qualified ISO 8601')
parser.add_argument('--allow-save', action='store_true')
parser.add_argument('--existing-title')
parser.add_argument('--schedule-id', type=int)
parser.add_argument('--credentials', type=Path, help='Approved member 296 credentials, only for explicit login')
parser.add_argument('--inspect-odsay-after-login', action='store_true')
parser.add_argument('--assert-quota-failure', action='store_true')
parser.add_argument('--inspect-tmap-after-login', action='store_true')
parser.add_argument('--expected-diagnostic', choices=('TRANSIT_ARRIVAL_UNAVAILABLE', 'TRANSIT_ARRIVAL_OUT_OF_HORIZON'))
parser.add_argument('--api-base', choices=('http://127.0.0.1:5522', PRIVATE_API_BASE, INCIDENT_API_BASE, REAL_ALTERNATE_API_BASE, QUOTA_ALTERNATE_API_BASE, *DATED_TIMETABLE_API_BASES), default='http://127.0.0.1:5522')
parser.add_argument('--fixture-phase', choices=('success', 'reconnect', 'early-transfer', 'dwell-transfer', 'first-alighting-late', 'onward-delay', 'early-transfer-risk', 'transfer-observed', 'transfer-first-unobserved', 'departure-boundary', 'planned-postdeparture', 'planned-alighting', 'planned-first-alighting', 'planned-upstream-warning', 'reported-boarding', 'unknown', 'missed', 'recovered', 'late', 'subminute-odsay'))
parser.add_argument('--fixture-evidence', type=Path, help='Private H2 phase result; verifies exact displayed time/duration')
parser.add_argument('--fixture-first-timetable-alighting', action='store_true')
parser.add_argument('--natural-evidence', type=Path, help='Private natural due-time Worker result')
parser.add_argument('--native-evidence', type=Path, help='Private Worker result, followed by actual native OS delivery')
parser.add_argument('--native-mode', choices=('inspect', 'foreground', 'background', 'terminated', 'locked', 'state'))
parser.add_argument('--real-evidence', type=Path, help='Scoped read-only real member-296 DB snapshot; accepted results only')
parser.add_argument('--real-isolated', action='store_true', help='Explicit separate H2 DB with real ETA providers, not mock fixture')
parser.add_argument('--create-driving', action='store_true', help='Select a real TMAP car route in the private installed-app creation flow')
parser.add_argument('--real-automatic', action='store_true', help='Real feeds + automatic scheduler + UI creation/native delivery in H2 only')
parser.add_argument('--real-isolated-evidence', type=Path)
parser.add_argument('--real-isolated-previous-evidence', type=Path,
                    help='Accepted pre-departure evaluation from the same private real-provider run')
parser.add_argument('--quota-evidence', type=Path, help='Synthetic quota Worker evidence; never actual provider acceptance')
args = parser.parse_args()
if args.fixture_first_timetable_alighting and args.fixture_phase != 'early-transfer':
    parser.error('Timetable alighting requires the early-transfer fixture')
timetable_method = 'testVerifyIsolatedOdsayTimetableSelection'
timetable_save = (args.only == timetable_method and args.allow_save and args.api_base in DATED_TIMETABLE_API_BASES
                  and args.real_isolated and not args.real_automatic)
if args.api_base in DATED_TIMETABLE_API_BASES and (
        not args.real_isolated or args.real_automatic or (args.allow_save and not timetable_save) or
        args.only not in ('testLoginDedicatedEtaAccount', timetable_method)):
    parser.error('The next-day timetable port accepts its synthetic login or read-only draft check')
if args.only == 'testVerifyIsolatedOdsayTimetableSelection' and (
        not args.real_isolated or args.api_base not in (PRIVATE_API_BASE, REAL_ALTERNATE_API_BASE, *DATED_TIMETABLE_API_BASES)
        or (args.allow_save and not timetable_save) or args.schedule_id != 363
        or args.title != 'ETA E2E real isolated fixture' or args.existing_title != args.title):
    parser.error('ODsay timetable selection requires the private read-only draft')
incident_methods = ('testVerifyIncidentCalendarDeparture', 'testVerifyIncidentStationBoard')
if args.api_base == INCIDENT_API_BASE and (
        args.only not in (*incident_methods, 'testLoginDedicatedEtaAccount') or args.real_isolated or args.allow_save
        or args.title != 'ETA E2E calendar 1'):
    parser.error('The alternate port is reserved for the synthetic incident')
quota_ui = args.only == 'testVerifyIsolatedQuotaEta'
alternate_fixture_assertion = args.only == 'testVerifyIsolatedEtaFixture' and args.fixture_phase in ('early-transfer', 'dwell-transfer', 'first-alighting-late', 'onward-delay', 'planned-alighting')
if args.api_base == QUOTA_ALTERNATE_API_BASE and (
        (args.only not in ('testLoginDedicatedEtaAccount', 'testVerifyIsolatedQuotaEta', 'testVerifyIsolatedNativeAlarmState')
         and not alternate_fixture_assertion)
        or args.real_isolated or args.allow_save or args.title != 'ETA E2E isolated fixture'):
    parser.error('The alternate synthetic port requires an approved private fixture assertion')
quota_expected = {}
if quota_ui:
    if (args.api_base not in (PRIVATE_API_BASE, QUOTA_ALTERNATE_API_BASE) or args.schedule_id != 363 or
            args.title != 'ETA E2E isolated fixture' or args.quota_evidence is None):
        parser.error('Quota UI verification is restricted to the private H2 fixture')
    quota_path = args.quota_evidence.resolve(strict=True)
    if not str(quota_path).startswith('/private/tmp/nolate-eta-mock-e2e.'):
        parser.error('Quota evidence must be private synthetic data')
    quota = json.loads(quota_path.read_text())
    if (quota.get('classification') != 'SYNTHETIC_PROVIDER_WORKER' or quota.get('providersMocked') is not True or
            quota.get('database') != 'H2_MEMORY_ONLY' or quota.get('physicalTransitHttpCalls') != 0 or
            quota.get('processed') != 1 or quota.get('scenario') not in
            ('quota-route', 'quota-timetable', 'quota-arrival', 'quota-recovered', 'optimization-timeout',
             'quality-unobserved', 'quality-departed', 'quality-stale', 'quality-unverified', 'quality-error', 'quality-timeout') or
            dt.datetime.fromisoformat(quota['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival)):
        parser.error('Wrong quota evidence scope or classification')
    accepted_quota = quota['scenario'] in ('quota-recovered', 'optimization-timeout')
    if quota['scenario'] == 'optimization-timeout' and (
            quota['injectedFaults'] != ['route:OPTIMIZATION_TIMEOUT'] or len(quota['routeRequests']) != 2):
        parser.error('Second-search timeout evidence is required; a cache hit is not a fault injection')
    if (accepted_quota and (quota['stale'] is not False or quota['failureCode'] is not None) or
            not accepted_quota and (quota['stale'] is not True or not quota['injectedFaults'])):
        parser.error('Quota outcome does not match the expected fault or recovery')
    quota_expected = {'TEST_RUNNER_E2E_QUOTA_ACCEPTED': '1' if accepted_quota else '0',
        'TEST_RUNNER_E2E_ARRIVAL_QUALITY_SCENARIO': quota['scenario'],
        'TEST_RUNNER_E2E_QUOTA_DEPARTURE_AT': dt.datetime.fromisoformat(quota['recommendedDepartureAt']).isoformat(),
        'TEST_RUNNER_E2E_QUOTA_DEPARTURE_CLOCK': dt.datetime.fromisoformat(quota['recommendedDepartureAt']).astimezone(
            dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')}
    if quota['scenario'] in ('quality-unobserved', 'quality-departed', 'quality-stale'):
        snapshot = quota.get('effectiveSnapshot') or {}
        route = snapshot.get('effectiveTransitRoute') or {}
        if snapshot.get('transitTimingBasis') != 'TIMETABLE_ONLY' or not route.get('arrivalAt'):
            parser.error('The timetable UI case requires its measured fixture arrival')
        seoul = dt.timezone(dt.timedelta(hours=9))
        arrival = dt.datetime.fromisoformat(route['arrivalAt']).astimezone(seoul)
        saved_minutes = json.loads(quota['savedScheduleInput']['selectedRouteJson'])['minutes']
        saved_departure = dt.datetime.fromisoformat(quota['targetArrivalAt']) - dt.timedelta(minutes=saved_minutes)
        protected_departure = dt.datetime.fromisoformat(quota['recommendedDepartureAt'])
        quota_expected['TEST_RUNNER_E2E_QUOTA_TIMETABLE_DEPARTURE'] = min(saved_departure, protected_departure).astimezone(seoul).strftime('%H:%M')
        quota_expected['TEST_RUNNER_E2E_QUOTA_TIMETABLE_SUMMARY'] = arrival.strftime('%H:%M') + ' 도착 예상 · 운행 시간표'
    if accepted_quota:
        epoch = dt.datetime.fromisoformat(quota['epoch'])
        for name, seconds in (('FIRST_BOARDING', 210), ('FIRST_ALIGHTING', 1410),
                              ('TRANSFER_BOARDING', 1800), ('TRANSFER_ALIGHTING', 2281)):
            quota_expected['TEST_RUNNER_E2E_RIDE_' + name] = (epoch + dt.timedelta(seconds=seconds)).astimezone(
                dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M:%S')
elif args.quota_evidence is not None:
    parser.error('Quota evidence is valid only for the explicit synthetic UI method')
real_expected = {}
mixed = False
if args.create_driving and not (args.real_automatic and args.only == 'testCreateIsolatedEtaJourney' and args.allow_save):
    parser.error('Driving creation requires the real isolated new schedule flow')
if args.real_automatic and not args.real_isolated:
    parser.error('Automatic real delivery requires explicit real isolation')
if args.api_base == REAL_ALTERNATE_API_BASE and (not args.real_isolated or args.real_automatic):
    parser.error('The alternate real port is restricted to manual real isolation')
if args.real_isolated:
    automatic_methods = ('testCreateIsolatedEtaJourney', 'testObserveIsolatedNativeAlarmDelivery', 'testVerifyIsolatedNativeAlarmState') if args.real_automatic else ()
    if (args.api_base not in (PRIVATE_API_BASE, REAL_ALTERNATE_API_BASE, *DATED_TIMETABLE_API_BASES) or args.title != 'ETA E2E real isolated fixture' or
            args.only not in ('testLoginDedicatedEtaAccount', 'testVerifyIsolatedRealProviderEta', 'testVerifyIsolatedRealProviderDiagnostic', 'testVerifyIsolatedRealProviderObservationExpiry', 'testVerifyIsolatedOdsayTimetableSelection', 'testInspectEtaJourney') + PLANNED_REAL_METHODS + automatic_methods):
        parser.error('Real isolation is restricted to its explicit account-296 methods on the separate memory DB')
    if args.only in PLANNED_REAL_METHODS:
        if args.real_isolated_evidence is None or args.real_isolated_previous_evidence is None:
            parser.error('Post-departure UI requires both real Worker evaluations')
        current_path = args.real_isolated_evidence.resolve(strict=True)
        previous_path = args.real_isolated_previous_evidence.resolve(strict=True)
        if (current_path.parent != previous_path.parent or
                not str(current_path).startswith('/private/tmp/nolate-eta-real-e2e.')):
            parser.error('Both evaluations must belong to one private real-provider run')
        current, previous = json.loads(current_path.read_text()), json.loads(previous_path.read_text())
        snapshot = current.get('effectiveSnapshot') or {}
        original_snapshot = previous.get('effectiveSnapshot') or {}
        if current_path == previous_path:
            # An expiry-only read inspects the same saved evaluation before a second Worker run.
            plan = snapshot.get('inProgressPlannedRoute') or snapshot.get('lastTimetablePlannedRoute') or snapshot.get('effectiveTransitRoute') or {}
            prior_route = original_snapshot.get('effectiveTransitRoute') if original_snapshot.get('accepted') else verified_timetable_plan(previous)
        else:
            plan = snapshot.get('inProgressPlannedRoute') or {}
            prior_route = accepted_departure_plan(original_snapshot) if original_snapshot.get('accepted') else verified_timetable_plan(previous)
        mixed = current.get('mixedRouteOrder') in ('bus-rail', 'rail-bus')
        observation = (qualifying_mixed_observation(current) if mixed else qualifying_planned_observation(current)) or {}
        pending = deferred_rail_bus_plan(previous) if mixed and observation else None
        if pending and plan:
            rail, stops = pending['railPlan'], pending['stops']
            bound_bus = (snapshot.get('plannedSeoulBusJourney') or {}).get('rides') or []
            service = bound_bus[0]['service'] if len(bound_bus) == 1 else None
            if (service and (rail['identity'], rail['departureAt']) == (plan['identity'], plan['departureAt']) and
                    (service['routeId'], service['boarding']['stationId'], service['alighting']['stationId'],
                     service['boarding']['arsId'], service['alighting']['arsId']) ==
                    tuple(stops[k] for k in ('routeId', 'from', 'to', 'fromArs', 'toArs'))):
                prior_route = plan
            else:
                pending = None
        evaluated = dt.datetime.fromisoformat(current['evaluatedAt'])
        source = dt.datetime.fromisoformat(observation['sourceUpdatedAt']) if observation.get('sourceUpdatedAt') else None
        same_train_mode = args.only == 'testVerifyIsolatedRealProviderPlannedArrival'
        warning_mode = args.only == 'testVerifyIsolatedRealProviderPlannedTimingFailure'
        update = snapshot.get('plannedRouteUpdate') or {}
        failure = update.get('failure')
        if warning_mode:
            if (not failure or failure not in ('EARLY_BOARDING_UNCONFIRMED', 'TRANSFER_RECONNECTION_UNAVAILABLE', 'TRAIN_STILL_BEFORE_TRANSFER', 'TIMELINE_INCONSISTENT')
                    or current_path == previous_path or update.get('route') or update.get('routeIdentity') != plan.get('identity')):
                parser.error('A retained timing conflict for the same evaluated route is required')
        elif failure:
            parser.error('An unresolved route cannot supply a provisional arrival')
        preserved_plan = snapshot.get('lastUpdatedPlannedRoute') or plan
        predicted = observation.get('predictedArrivalAt') if same_train_mode else preserved_plan.get('arrivalAt')
        read_at = dt.datetime.now(dt.timezone.utc)
        observation_is_valid = (observation.get('routeIdentity') == plan.get('identity') and
                                source is not None and 0 <= (evaluated - source).total_seconds() <= observation.get('maxAgeSeconds', 120))
        if (any(row.get('classification') != 'REAL_PROVIDER_ISOLATED_WORKER' or
                row.get('database') != 'H2_MEMORY_ONLY' or row.get('providersMocked') is not False or
                row.get('clockMode') != 'SYSTEM_WALL_CLOCK' or row.get('memberId') != 296 or
                row.get('scheduleId') != 363 or row.get('processed') != 1 for row in (previous, current)) or
                (previous.get('stale') is not False or previous.get('source') != 'LIVE_PROVIDER') and
                verified_timetable_plan(previous) is None and pending is None or
                not prior_route or plan != prior_route or
                preserved_plan.get('identity') != plan.get('identity') or
                preserved_plan.get('departureAt') != plan.get('departureAt') or
                (not observation_is_valid if same_train_mode else bool(observation)) or
                (evaluated if same_train_mode else read_at) < dt.datetime.fromisoformat(plan['departureAt']) or
                current['recommendedDepartureAt'] != previous['recommendedDepartureAt'] or
                dt.datetime.fromisoformat(current['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival) or
                (same_train_mode and abs((read_at - evaluated).total_seconds()) > 180) or
                (mixed and same_train_mode and (read_at - source).total_seconds() > observation['maxAgeSeconds']) or
                not predicted or read_at >= dt.datetime.fromisoformat(predicted)):
            parser.error('A scoped real post-departure plan and frozen departure are required')
        real_expected = {'TEST_RUNNER_E2E_REAL_ISOLATED': '1',
                         'TEST_RUNNER_E2E_REAL_DEPARTURE_AT': previous['recommendedDepartureAt'],
                         'TEST_RUNNER_E2E_REAL_DEPARTURE_CLOCK': dt.datetime.fromisoformat(
                             previous['recommendedDepartureAt']).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')}
        if warning_mode:
            real_expected['TEST_RUNNER_E2E_REAL_TIMING_FAILURE'] = failure
        else:
            real_expected['TEST_RUNNER_E2E_REAL_PROVISIONAL_CLOCK'] = dt.datetime.fromisoformat(
                predicted).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')
        shown_route = None if warning_mode else (observation.get('effectiveTransitRoute') if same_train_mode else preserved_plan)
        set_real_ride_intervals(real_expected, shown_route)
        if shown_route and all(s.get('rideTiming') for s in shown_route['segments'] if s['kind'] == 'SUBWAY'):
            clock = lambda value, fmt: dt.datetime.fromisoformat(value).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime(fmt)
            if mixed:
                bus, = (s for s in shown_route['segments'] if s['kind'] == 'BUS')
                times = bus['busRidePrediction']
                if times.get('reportedAlightingAt'):
                    boarding_label, alighting_label = '승차 계획', '하차 정류장 도착 보고'
                elif same_train_mode and times.get('alightingObservationSourceUpdatedAt'):
                    boarding_label, alighting_label = '승차 계획', '같은 버스 하차 예보'
                else:
                    boarding_label, alighting_label = '승차 정류장 도착 예측', '하차 정류장 도착 예측'
                real_expected['TEST_RUNNER_E2E_REAL_PROVISIONAL_BUS'] = (
                    f"{clock(times['boardingAt'], '%H:%M:%S')} {boarding_label} → "
                    f"{clock(times['alightingAt'], '%H:%M:%S')} {alighting_label}"
                )
                real_expected['TEST_RUNNER_E2E_REAL_MIXED_ORDER'] = current['mixedRouteOrder']
                transfer = shown_route['segments'][2]
                if transfer.get('durationSeconds'):
                    real_expected['TEST_RUNNER_E2E_REAL_MIXED_WALK'] = f"환승 도보 · 약 {_duration(transfer['durationSeconds'])}"
            provider = shown_route['provider']
            if provider not in ('odsay', 'tmap'):
                parser.error('Expected a saved ODsay or Tmap rail for the planned journey')
            rail_prefix = 'route-step-row-odsay-leg-' if provider == 'odsay' else 'route-step-row-leg-'
            real_expected['TEST_RUNNER_E2E_REAL_PROVISIONAL_RIDES'] = json.dumps([
                {'rowIdentifier': f"{rail_prefix}{s['sequence']}", 'train': selected_train_number(s),
                 'board': clock(s['rideTiming']['predictedBoardingAt'], '%H:%M'),
                 'alight': clock(s['rideTiming']['predictedArrivalAt'], '%H:%M'),
                 'boardSeconds': clock(s['rideTiming']['predictedBoardingAt'], '%H:%M:%S'),
                 'alightSeconds': clock(s['rideTiming']['predictedArrivalAt'], '%H:%M:%S'),
                 'alightingLabel': '하차역 도착 보고' if s['rideTiming'].get('reportedAlightingAt') else '예상 하차'}
                for s in shown_route['segments'] if s['kind'] == 'SUBWAY'])
    if args.only == 'testVerifyIsolatedRealProviderObservationExpiry':
        if args.real_isolated_evidence is None:
            parser.error('Original accepted Worker evidence is required for an expired API read')
        expiry_path = args.real_isolated_evidence.resolve(strict=True)
        if not str(expiry_path).startswith('/private/tmp/nolate-eta-real-e2e.'):
            parser.error('Expiry verification is restricted to private real-provider evidence')
        original = json.loads(expiry_path.read_text())
        observation = (original.get('effectiveSnapshot') or {}).get('firstBoardingObservation') or {}
        if (original.get('classification') != 'REAL_PROVIDER_ISOLATED_WORKER' or
                original.get('database') != 'H2_MEMORY_ONLY' or original.get('providersMocked') is not False or
                original.get('clockMode') != 'SYSTEM_WALL_CLOCK' or original.get('memberId') != 296 or
                original.get('scheduleId') != 363 or original.get('stale') is not False or
                original.get('source') != 'LIVE_PROVIDER' or original.get('failureReason') is not None or
                (original.get('effectiveSnapshot') or {}).get('accepted') is not True or
                not observation.get('sourceUpdatedAt') or not observation.get('evaluatedAt') or
                dt.datetime.fromisoformat(original['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival)):
            parser.error('Expiry verification must retain an actual accepted isolated evaluation')
        expired_at = max(dt.datetime.fromisoformat(observation[k]) for k in ('sourceUpdatedAt', 'evaluatedAt')) + dt.timedelta(seconds=121)
        if dt.datetime.now(dt.timezone.utc) < expired_at:
            parser.error('The actual wall clock has not passed the original observation expiry')
        real_expected = {'TEST_RUNNER_E2E_REAL_ISOLATED': '1',
                         'TEST_RUNNER_E2E_REAL_OBSERVATION_EXPIRY': '1',
                         'TEST_RUNNER_E2E_REAL_DIAGNOSTIC_WARNING': diagnostic_warning('TRANSIT_ARRIVAL_SOURCE_STALE:'),
                         'TEST_RUNNER_E2E_REAL_FORBID_FUTURE_PREVIEW': '1',
                         'TEST_RUNNER_E2E_REAL_DEPARTURE_CLOCK': dt.datetime.fromisoformat(original['recommendedDepartureAt']).astimezone(
                             dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')}
    if args.only == 'testVerifyIsolatedRealProviderDiagnostic':
        if args.real_isolated_evidence is None:
            parser.error('Fresh rejected real Worker evidence is required')
        diagnostic_path = args.real_isolated_evidence.resolve(strict=True)
        if not str(diagnostic_path).startswith('/private/tmp/nolate-eta-real-e2e.'):
            parser.error('Diagnostic evidence must use real-provider isolation')
        diagnostic = json.loads(diagnostic_path.read_text())
        if (diagnostic.get('classification') != 'REAL_PROVIDER_ISOLATED_WORKER' or
                diagnostic.get('database') != 'H2_MEMORY_ONLY' or diagnostic.get('providersMocked') is not False or
                diagnostic.get('clockMode') != 'SYSTEM_WALL_CLOCK' or diagnostic.get('memberId') != 296 or
                diagnostic.get('scheduleId') != 363 or diagnostic.get('processed') != 1 or
                diagnostic.get('journeyProvider') != 'odsay' or diagnostic.get('stale') is not True or
                not diagnostic.get('failureReason') or (diagnostic.get('effectiveSnapshot') or {}).get('accepted') is True):
            parser.error('Diagnostic UI requires an actually rejected ODsay evaluation')
        if (abs((dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(diagnostic['evaluatedAt'])).total_seconds()) > 180 or
                dt.datetime.fromisoformat(diagnostic['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival)):
            parser.error('Fresh diagnostic must retain the isolated target')
        real_expected = {'TEST_RUNNER_E2E_REAL_ISOLATED': '1',
                         'TEST_RUNNER_E2E_REAL_DIAGNOSTIC_WARNING':
                             diagnostic_warning(diagnostic['failureReason']),
                         'TEST_RUNNER_E2E_REAL_DEPARTURE_CLOCK': dt.datetime.fromisoformat(diagnostic['recommendedDepartureAt']).astimezone(
                             dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')}
        from eta_planned_route_evidence import verified_timetable_plan
        independent_future = verified_timetable_plan(diagnostic)
        future = independent_future or (diagnostic.get('effectiveSnapshot') or {}).get('effectiveTransitRoute')
        timetable_preview = independent_future is not None or diagnostic['failureReason'].startswith(
            ('TRANSIT_TRAIN_NOT_YET_OBSERVED:', 'TRANSIT_ARRIVAL_SOURCE_STALE:')) and (
            diagnostic.get('source') == 'TIMETABLE_PROVIDER' and future is not None)
        if not timetable_preview:
            real_expected['TEST_RUNNER_E2E_REAL_FORBID_FUTURE_PREVIEW'] = '1'
        withheld_future = preview_exclusion(diagnostic, future) if timetable_preview else None
        if withheld_future:
            # The API intentionally hides departed or late timetable candidates.
            # Test that absence; never weaken production freshness/visibility to display it.
            real_expected['TEST_RUNNER_E2E_REAL_FUTURE_WITHHELD'] = withheld_future
        elif timetable_preview:
            def seoul_clock(value):
                return dt.datetime.fromisoformat(value).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')
            real_expected['TEST_RUNNER_E2E_REAL_FUTURE_SUMMARY'] = seoul_clock(future['arrivalAt']) + ' 도착 예상 · 운행 시간표'
            real_expected['TEST_RUNNER_E2E_REAL_FUTURE_DEPARTURE_AT'] = future['departureAt']
            set_real_ride_intervals(real_expected, future)
            if diagnostic['effectiveSnapshot'].get('transitRouteProvenance') == 'SELECTED_ROUTE_PRESERVED':
                saved = json.loads((diagnostic_path.parent / 'selected-route.json').read_text())['routeInfo']
                steps = [s for s in saved['steps'] if s['type'] not in ('ORIGIN', 'DESTINATION')]
                segments = sorted(future['segments'], key=lambda s: s['sequence'])
                if (saved.get('provider') != future['provider'] or
                        [step['type'] for step in steps] != [s['kind'] for s in segments]):
                    parser.error('Selected timetable and saved route must share their provider and ordered steps')
                real_expected['TEST_RUNNER_E2E_REAL_FUTURE_RAIL'] = json.dumps([
                    ['route-step-row-' + step['id'], seoul_clock(segment['rideTiming']['predictedBoardingAt']) + ' 승차 계획',
                     seoul_clock(segment['rideTiming']['predictedArrivalAt'])]
                    for step, segment in zip(steps, segments) if segment['kind'] == 'SUBWAY'], ensure_ascii=False)
    if args.only == 'testVerifyIsolatedRealProviderEta':
        if args.real_isolated_evidence is None:
            parser.error('Fresh real Worker evidence is required')
        real_isolated_path = args.real_isolated_evidence.resolve(strict=True)
        if not str(real_isolated_path).startswith('/private/tmp/nolate-eta-real-e2e.'):
            parser.error('Real-isolated evidence must use its distinct private scope')
        isolated = json.loads(real_isolated_path.read_text())
        if (isolated.get('classification') != 'REAL_PROVIDER_ISOLATED_WORKER' or
                isolated.get('database') != 'H2_MEMORY_ONLY' or isolated.get('providersMocked') is not False or
                isolated.get('clockMode') != 'SYSTEM_WALL_CLOCK' or isolated.get('memberId') != 296 or
                isolated.get('scheduleId') != 363 or isolated.get('processed') != 1 or
                isolated.get('source') != 'LIVE_PROVIDER' or isolated.get('stale') is not False or
                isolated.get('failureReason') is not None or
                isolated.get('effectiveSnapshot', {}).get('accepted') is not True):
            parser.error('Rejected or synthetic ETA cannot satisfy actual-provider acceptance')
        if abs((dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(isolated['evaluatedAt'])).total_seconds()) > 180:
            parser.error('Collect a fresh real-isolated Worker evaluation')
        if (dt.datetime.fromisoformat(isolated['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival) or
                dt.datetime.fromisoformat(isolated['predictedArrivalAt']) > dt.datetime.fromisoformat(args.target_arrival)):
            parser.error('Actual ETA must meet the saved target')
        real_expected = {'TEST_RUNNER_E2E_REAL_ISOLATED': '1',
                         'TEST_RUNNER_E2E_REAL_DEPARTURE_AT': isolated['recommendedDepartureAt'],
                         'TEST_RUNNER_E2E_REAL_DEPARTURE_CLOCK': dt.datetime.fromisoformat(isolated['recommendedDepartureAt']).astimezone(
                             dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M'),
                         'TEST_RUNNER_E2E_REAL_ARRIVAL_CLOCK': dt.datetime.fromisoformat(isolated['predictedArrivalAt']).astimezone(
                             dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M'),
                         'TEST_RUNNER_E2E_REAL_MINUTES': str(isolated['travelMinutes'])}
        effective_snapshot = isolated['effectiveSnapshot']
        route = effective_snapshot['effectiveTransitRoute']
        direct_bus = isolated.get('publicDirectSeoulBus') is True
        try:
            labels = accepted_ride_labels(route)
        except (KeyError, TypeError, ValueError):
            parser.error('Actual first and transfer ride clocks are required')
        if direct_bus:
            if (len(labels) != 1 or route['provider'] != 'odsay' or effective_snapshot.get('routeChanged') is not False or
                    [segment['kind'] for segment in route['segments']] != ['WALK', 'BUS', 'WALK'] or
                    route['segments'][1].get('lineName') != '360' or
                    effective_snapshot.get('transitTimingBasis') != 'SAME_BUS_BOARDING_AND_ALIGHTING_REALTIME'):
                parser.error('The scoped direct 360 must have a real matched boarding and alighting forecast')
            real_expected['TEST_RUNNER_E2E_REAL_DIRECT_BUS'] = '1'
        elif len(labels) < 2:
            parser.error('Actual first and transfer ride clocks are required')
        real_expected['TEST_RUNNER_E2E_REAL_RIDE_TEXT'] = json.dumps(labels, ensure_ascii=False)
        def boarding_clock_label(timing):
            if timing['basis'] in ('FIRST_BOARDING_REALTIME_ADJUSTED_TIMETABLE', 'FIRST_RIDE_BOARDING_AND_ALIGHTING_REALTIME',
                                   'FIRST_BOARDING_REALTIME_TIMETABLE_ALIGHTING',
                                   'TRANSFER_BOARDING_REALTIME_ADJUSTED_TIMETABLE', 'TRANSFER_BOARDING_REALTIME_TIMETABLE_ALIGHTING'):
                return '승차역 열차 도착 예측'
            return '승차'
        if effective_snapshot.get('routeChanged') is False:
            set_real_ride_intervals(real_expected, route)
        if (args.api_base == REAL_ALTERNATE_API_BASE and isolated.get('journeyProvider') == 'odsay'
                and effective_snapshot.get('routeChanged') is False):
            station_zone = dt.timezone(dt.timedelta(hours=9))
            real_expected['TEST_RUNNER_E2E_REAL_MATCHED_RAIL'] = json.dumps([
                [
                    f"route-step-row-odsay-leg-{segment['sequence']}",
                    dt.datetime.fromisoformat(segment['rideTiming']['predictedBoardingAt']).astimezone(station_zone).strftime('%H:%M') +
                    (' 열차 도착 예측' if boarding_clock_label(segment['rideTiming']) == '승차역 열차 도착 예측' else ''),
                    dt.datetime.fromisoformat(segment['rideTiming']['predictedArrivalAt']).astimezone(station_zone).strftime('%H:%M'),
                ]
                for segment in effective_snapshot['effectiveTransitRoute']['segments'] if segment['kind'] == 'SUBWAY'
            ])
        # Compare original WALK distance with the rendered itinerary, not just the ETA clocks.
        walking = []
        for segment in isolated['effectiveSnapshot']['effectiveTransitRoute']['segments']:
            if segment['kind'] != 'WALK':
                continue
            geometry = segment.get('walkingGeometry') or {}
            meters = geometry.get('distanceMeters')
            if isinstance(meters, int) and not isinstance(meters, bool) and meters >= 0:
                scope = {'ACCESS': '접근 도보', 'TRANSFER': '환승 도보', 'EGRESS': '도착 도보'}.get(
                    segment.get('walkingScope'), '도보')
                tokens = [scope, str(meters) + 'm']
                seconds = segment.get('durationSeconds')
                if (isinstance(seconds, int) and not isinstance(seconds, bool) and seconds >= 0 and
                        (seconds + 59) // 60 == segment['durationMinutes']):
                    # 실제 설치 앱의 초 단위 표시까지 확인한다. 거리만 일치하면 통과시키지 않는다.
                    duration = ([str(seconds // 60) + '분'] if seconds >= 60 else [])
                    if seconds % 60 or seconds == 0:
                        duration.append(str(seconds % 60) + '초')
                    tokens.append('약 ' + ' '.join(duration))
                walking.append(tokens)
        expected_walks = ['접근 도보', '도착 도보'] if direct_bus else ['접근 도보', '환승 도보', '도착 도보']
        if isolated.get('journeyProvider') == 'odsay' and [tokens[0] for tokens in walking] != expected_walks:
            parser.error('Recorded public ODsay fixture must preserve the walking distances for its route')
        real_expected['TEST_RUNNER_E2E_REAL_WALK_TEXT'] = json.dumps(walking, ensure_ascii=False)
elif args.real_isolated_evidence is not None or args.real_isolated_previous_evidence is not None or args.only in PLANNED_REAL_METHODS + ('testVerifyIsolatedRealProviderEta', 'testVerifyIsolatedRealProviderDiagnostic', 'testVerifyIsolatedRealProviderObservationExpiry'):
    parser.error('Real-isolated verification requires its explicit mode')
if args.only in ('testVerifyAcceptedRealEtaComparison', 'testVerifyRealEtaDiagnostic', 'testVerifyRealLateEtaComparison', 'testVerifyProtectedRealEtaDiagnostic'):
    real_scopes = {'ETA E2E NAVER 1007 02': ('365', '02'), 'ETA E2E NAVER 1007 03': ('366', '03'),
                   'ETA E2E NAVER 1007 04': ('367', '04')}
    if args.api_base != 'http://127.0.0.1:5522' or args.title not in real_scopes or args.real_evidence is None:
        parser.error('Accepted real ETA UI verification requires the scoped new comparison on 5522')
    expected_schedule_id, comparison_suffix = real_scopes[args.title]
    real_path = args.real_evidence.resolve(strict=True)
    if not str(real_path).startswith('/private/tmp/nolate-real-naver-requery-' + comparison_suffix + '-'):
        parser.error('Only the scoped real-provider evidence is accepted')
    real = json.loads(real_path.read_text())
    if len(real['schedules']) != 1 or len(real['jobs']) != 1 or not real['history']:
        parser.error('A single saved schedule and actual Worker evaluation are required')
    schedule, job, history = real['schedules'][0], real['jobs'][0], real['history'][0]
    utc = dt.timezone.utc
    parse_db = lambda value: dt.datetime.fromisoformat(value).replace(tzinfo=utc)
    if (schedule['id'] != expected_schedule_id or schedule['member_id'] != '296' or schedule['title'] != args.title or
            job['member_id'] != '296' or job['schedule_id'] != schedule['id'] or
            history['member_id'] != '296' or history['schedule_id'] != schedule['id'] or
            parse_db(schedule['start_at']) != dt.datetime.fromisoformat(args.target_arrival)):
        parser.error('Real evidence scope/target mismatch')
    if abs((dt.datetime.now(utc) - parse_db(history['evaluated_at'])).total_seconds()) > 180:
        parser.error('Real Worker evidence is too old; collect a fresh evaluation first')
    effective = json.loads(job['last_effective_transit_route_json'])
    departure = parse_db(job['last_recommended_departure_at'])
    accepted = args.only == 'testVerifyAcceptedRealEtaComparison'
    late = args.only == 'testVerifyRealLateEtaComparison'
    protected = args.only == 'testVerifyProtectedRealEtaDiagnostic'
    if accepted:
        if (job['last_eta_source'] != 'LIVE_PROVIDER' or job['last_eta_stale'] != '0' or job['last_eta_failure_reason'] is not None or
                history['eta_source'] != 'LIVE_PROVIDER' or history['eta_stale'] != '0' or history['failure_reason'] is not None):
            parser.error('Fallback/degraded requery is not accepted realtime ETA; no successful UI test may be claimed')
        if effective.get('accepted') is not True or effective.get('effectiveTransitRoute', {}).get('provider') != 'tmap':
            parser.error('Expected a real refreshed Tmap journey')
        if parse_db(job['last_predicted_arrival_at']) > dt.datetime.fromisoformat(args.target_arrival):
            parser.error('Accepted ETA must satisfy the saved arrival deadline')
    elif late:
        if (job['last_eta_source'] != 'LIVE_PROVIDER' or job['last_eta_stale'] != '1' or
                history['eta_source'] != 'LIVE_PROVIDER' or history['eta_stale'] != '1' or
                not (job['last_eta_failure_reason'] or '').startswith('TRANSIT_ON_TIME_ARRIVAL_UNAVAILABLE:') or
                not (history['failure_reason'] or '').startswith('TRANSIT_ON_TIME_ARRIVAL_UNAVAILABLE:') or
                effective.get('accepted') is not False or effective.get('effectiveTransitRoute', {}).get('provider') != 'tmap' or
                (effective.get('firstBoardingObservation') or {}).get('provider') != 'seoul-openapi' or
                parse_db(history['predicted_arrival_at']) <= dt.datetime.fromisoformat(args.target_arrival)):
            parser.error('Late UI verification requires a genuinely observed realtime train and missed arrival deadline')
    elif protected:
        if (schedule['id'] != '367' or job['last_eta_source'] != 'SELECTED_ROUTE' or job['last_eta_stale'] != '1' or
                not (job['last_eta_failure_reason'] or '').startswith('TRANSIT_ITINERARY_REFRESH_UNSUPPORTED:') or
                not (history['failure_reason'] or '').startswith('TRANSIT_ITINERARY_REFRESH_UNSUPPORTED:') or
                len(real['personalPlans']) != 1 or departure >= parse_db(real['personalPlans'][0]['depart_at'])):
            parser.error('Protected UI verification requires the observed earlier protected time after an actual failure')
    elif (job['last_eta_source'] != 'TIMETABLE_PROVIDER' or job['last_eta_stale'] != '1' or
            not (job['last_eta_failure_reason'] or '').startswith('TRANSIT_ARRIVAL_UNAVAILABLE:') or
            effective.get('accepted') is not False or effective.get('effectiveTransitRoute', {}).get('provider') != 'tmap'):
        parser.error('This diagnostic UI test requires an actual unaccepted Tmap timetable evaluation')
    real_expected = {'TEST_RUNNER_E2E_REAL_ACCEPTED': '1' if accepted else '0',
                     'TEST_RUNNER_E2E_REAL_PROTECTED': '1' if protected else '0',
                     'TEST_RUNNER_E2E_REAL_LATE': '1' if late else '0',
                     'TEST_RUNNER_E2E_REAL_SCHEDULE_ID': schedule['id'],
                     'TEST_RUNNER_E2E_REAL_DEPARTURE_CLOCK': departure.astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')}
elif args.real_evidence is not None:
    parser.error('Real evidence is restricted to its explicit accepted UI verification')
if args.only in ('testPrepareNaverComparisonJourney', 'testCommitNaverComparisonJourney'):
    if args.api_base != 'http://127.0.0.1:5522' or not args.title.startswith('ETA E2E NAVER ') or args.schedule_id is not None:
        parser.error('Real map comparison creates a new synthetic member-296 schedule on 5522 only')
native_methods = ('testInspectIsolatedNativeAlarm', 'testObserveIsolatedNativeAlarmDelivery', 'testVerifyIsolatedNativeAlarmState')
native_expected = {}
native_with_fixture = (args.only == 'testVerifyIsolatedEtaFixture' and args.fixture_phase == 'subminute-odsay'
                       and args.native_mode == 'state' and args.native_evidence is not None
                       and args.native_evidence == args.fixture_evidence and not args.real_automatic)
if args.only in native_methods or native_with_fixture:
    native_title = 'ETA E2E real isolated fixture' if args.real_automatic else 'ETA E2E isolated fixture'
    if args.api_base not in (PRIVATE_API_BASE, QUOTA_ALTERNATE_API_BASE) or args.schedule_id != 363 or args.title != native_title:
        parser.error('Native delivery tests require the isolated H2 fixture only')
    if args.native_evidence is None or args.native_mode is None:
        parser.error('Explicit native evidence and mode are required')
    if ((args.only == native_methods[0]) != (args.native_mode == 'inspect') or
            (args.only == native_methods[2] or native_with_fixture) != (args.native_mode == 'state')):
        parser.error('Inspection and delivery are separate methods')
    native_path = args.native_evidence.resolve(strict=True)
    if not str(native_path).startswith('/private/tmp/nolate-eta-real-e2e.' if args.real_automatic else '/private/tmp/nolate-eta-mock-e2e.'):
        parser.error('Only private evidence is accepted')
    native = json.loads(native_path.read_text())
    if native_with_fixture and native.get('subminuteBus') is not True:
        parser.error('Combined state inspection requires the sub-minute bus fixture')
    if args.real_automatic and (native.get('providersMocked') is not False or native.get('automaticScheduling') is not True
            or not native.get('executionThread', '').startswith('nolate-scheduler-')
            or native.get('successfulUiCreateCount') != 1 or native.get('database') != 'H2_MEMORY_ONLY'):
        parser.error('Only an actual scheduler evaluation of the UI-created private schedule may drive real native delivery')
    if (native['processed'] != 1 or (native['stale'] and args.native_mode != 'state') or
            native['savedScheduleInput']['memberId'] != 296 or
            native['savedScheduleInput']['scheduleId'] != 363):
        parser.error('An accepted synthetic Worker evaluation is required')
    if dt.datetime.fromisoformat(native['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival):
        parser.error('Native test target differs from the saved fixture')
    if args.native_mode == 'state':
        states = [s for s in native['alarmStates'] if s['member_id'] == 296 and s['schedule_id'] == 363]
        if len(states) != 1 or states[0]['operation'] not in ('UPSERT', 'CANCEL'):
            parser.error('A single scoped Worker alarm command is required')
        state = states[0]
        native_expected = {'TEST_RUNNER_E2E_NATIVE_MODE': 'state',
                           'TEST_RUNNER_E2E_NATIVE_OPERATION': state['operation'],
                           'TEST_RUNNER_E2E_NATIVE_GENERATION': str(state['generation'])}
        if state['operation'] == 'UPSERT':
            departure = dt.datetime.fromisoformat(state['trigger_at'])
            if departure <= dt.datetime.now(dt.timezone.utc) + dt.timedelta(seconds=5):
                parser.error('An expired UPSERT cannot prove a future OS reservation; use a fresh private evaluation')
            native_expected['TEST_RUNNER_E2E_NATIVE_TRIGGER'] = departure.isoformat(timespec='seconds')
            occurrences = json.loads(state['alarm_occurrences_json'])
            plan = [{'occurrenceId': item['occurrenceId'], 'triggerAt': item['triggerAt']} for item in occurrences]
            if (not plan or len({item['occurrenceId'] for item in plan}) != len(plan) or
                    not any(item['occurrenceId'] == 'M0' and dt.datetime.fromisoformat(item['triggerAt']) == departure for item in plan)):
                parser.error('A unique occurrence plan matching the departure is required')
            native_expected['TEST_RUNNER_E2E_NATIVE_PLAN'] = json.dumps(plan)
        elif state['trigger_at'] is not None:
            parser.error('Cancelled commands must not retain a trigger')
    else:
        departure = dt.datetime.fromisoformat(native['recommendedDepartureAt'])
        matching_states = [state for state in native['alarmStates']
                           if state['member_id'] == 296 and state['schedule_id'] == 363
                           and state['operation'] == 'UPSERT'
                           and dt.datetime.fromisoformat(state['trigger_at']) == departure]
        if len(matching_states) != 1:
            parser.error('The active alarm must match this Worker evaluation; an earlier protected alarm is not a new delivery test')
        native_expected = {'TEST_RUNNER_E2E_NATIVE_MODE': args.native_mode,
                           'TEST_RUNNER_E2E_NATIVE_TRIGGER': departure.isoformat(timespec='seconds')}
elif args.native_evidence is not None or args.native_mode is not None:
    parser.error('Native arguments are scoped to their explicit test methods')
private_target_save = args.only == 'testSaveIsolatedEtaTarget'
if args.only in incident_methods and (
        args.api_base not in (PRIVATE_API_BASE, INCIDENT_API_BASE) or args.title != 'ETA E2E calendar 1' or args.allow_save):
    parser.error('Incident UI verification requires the read-only private H2 fixture')
private_notice = args.only == 'testDismissPrivateSharingDisabledNotice'
private_create = args.only == 'testCreateIsolatedEtaJourney'
if private_create and (args.api_base != 'http://127.0.0.1:5523' or args.title != ('ETA E2E real isolated fixture' if args.real_automatic else 'ETA E2E isolated fixture') or args.schedule_id is not None):
    parser.error('New UI creation is allowed only in marked private H2, with no existing schedule')
if private_notice and (args.api_base != 'http://127.0.0.1:5523' or args.title != 'ETA E2E isolated fixture'):
    parser.error('Only the observed sharing-disabled notice in private H2 may be acknowledged')
if private_target_save and (args.api_base != 'http://127.0.0.1:5523' or args.title != 'ETA E2E isolated fixture' or args.schedule_id != 363):
    parser.error('Target-save contract E2E is restricted to the marked private H2 server and fixture')
unlocated_route_test = args.only in ('testSaveUnlocatedDestinationRoute', 'testVerifyUnlocatedDestinationRouteReopened')
if unlocated_route_test and (args.api_base != 'http://127.0.0.1:5523' or args.title != 'ETA E2E unlocated' or
                             args.schedule_id != 363 or args.existing_title != 'E2E 도착지만 저장'):
    parser.error('Unlocated-destination route E2E is restricted to its private H2 fixture')
fixture_methods = ('testVerifyIsolatedEtaFixture', 'testVerifyIsolatedCalendarDepartureSummary')
if args.fixture_phase is not None and (args.only not in fixture_methods or (
        args.api_base != PRIVATE_API_BASE and not (args.api_base == QUOTA_ALTERNATE_API_BASE and alternate_fixture_assertion))):
    parser.error('Mock fixture assertions require the private H2 server and their explicit UI method')
if args.only in fixture_methods and args.fixture_phase is None:
    parser.error('Explicit fixture phase is required')
fixture_expected = {}
natural_ui = args.only == 'testVerifyNaturalEtaFixture'
if natural_ui:
    if args.api_base != 'http://127.0.0.1:5523' or args.title != 'ETA E2E isolated fixture' or args.natural_evidence is None:
        parser.error('Natural-cadence UI verification requires explicit private H2 evidence')
    path = args.natural_evidence.resolve(strict=True)
    if not str(path).startswith('/private/tmp/nolate-eta-mock-e2e.'):
        parser.error('Natural result must come from private H2')
    natural = json.loads(path.read_text())
    after = natural['after']
    if natural['processed'] != 1 or natural['clockMode'] != 'TEST_CLOCK_NO_WALL_TIME_WAIT':
        parser.error('A processed natural due-time evaluation is required')
    if dt.datetime.fromisoformat(natural['savedScheduleInput']['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival):
        parser.error('Natural result target does not match the actual UI schedule')
    if after['last_eta_stale'] or after['last_eta_source'] != 'LIVE_PROVIDER':
        parser.error('This UI assertion is restricted to a recovered accepted result')
    departure = dt.datetime.fromisoformat(after['last_recommended_departure_at'])
    predicted = dt.datetime.fromisoformat(after['last_predicted_arrival_at'])
    # Duration from the actual accepted journey starts at the provider search epoch;
    # Worker may keep an earlier conservative notification departure independently.
    epoch = dt.datetime.strptime(natural['routeRequests'][0]['searchDttm'], '%Y%m%d%H%M').replace(tzinfo=dt.timezone(dt.timedelta(hours=9)))
    if predicted != epoch + dt.timedelta(seconds=2452):
        parser.error('Recovered duration differs from the independent mock timetable expectation')
    fixture_expected = {
        'TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK': departure.astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M'),
        'TEST_RUNNER_E2E_FIXTURE_MINUTES': '41',
    }
elif args.natural_evidence is not None:
    parser.error('Natural evidence is valid only for its explicit private UI assertion')
if args.fixture_phase:
    if args.fixture_evidence is None:
        parser.error('Exact fixture evidence is required, not just a successful-looking label')
    evidence_path = args.fixture_evidence.resolve(strict=True)
    if not str(evidence_path).startswith('/private/tmp/nolate-eta-mock-e2e.'):
        parser.error('Fixture evidence must come from the private isolated run')
    evidence = json.loads(evidence_path.read_text())
    if evidence.get('phase') != args.fixture_phase or evidence.get('processed') != 1:
        parser.error('Fixture phase was not processed exactly once')
    if dt.datetime.fromisoformat(evidence['targetArrivalAt']) != dt.datetime.fromisoformat(args.target_arrival):
        parser.error('UI target must match the actual private schedule')
    if args.fixture_phase in ('success', 'reconnect', 'early-transfer', 'dwell-transfer', 'first-alighting-late', 'onward-delay', 'transfer-observed', 'recovered'):
        # These expectations are independent of the returned ETA values.
        epoch = dt.datetime.fromisoformat(evidence['epoch'])
        fixture_expected = {
            'TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK': epoch.astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M'),
            'TEST_RUNNER_E2E_FIXTURE_MINUTES': '27' if args.fixture_phase == 'transfer-observed' else
                '28' if args.fixture_phase == 'early-transfer' else '41' if args.fixture_phase == 'success' else '46',
        }
        if args.only == 'testVerifyIsolatedCalendarDepartureSummary':
            if (args.fixture_phase != 'success' or args.api_base != PRIVATE_API_BASE or args.schedule_id != 363 or
                    args.title != 'ETA E2E isolated fixture' or evidence.get('source') != 'LIVE_PROVIDER' or evidence.get('stale')):
                parser.error('Calendar parity requires the exact accepted isolated fixture')
            departure = dt.datetime.fromisoformat(evidence['recommendedDepartureAt']).astimezone(
                dt.timezone(dt.timedelta(hours=9)))
            meridiem = '오전' if departure.hour < 12 else '오후'
            fixture_expected.update(
                TEST_RUNNER_E2E_FIXTURE_AGENDA_DEPARTURE=f'{meridiem} {departure.hour % 12 or 12}:{departure.minute:02d} 출발',
                TEST_RUNNER_E2E_FIXTURE_WORKER_CLOCK=departure.strftime('%H:%M'),
            )
        transfers = [leg['transferTiming'] for leg in evidence['effectiveSnapshot']['effectiveTransitRoute']['segments']
                     if leg.get('transferTiming')]
        if intervals := first_ride_intervals(evidence['effectiveSnapshot']['effectiveTransitRoute']):
            fixture_expected['TEST_RUNNER_E2E_FIXTURE_FIRST_INTERVALS'] = intervals['wait'] + ' · ' + intervals['ride']
            fixture_expected['TEST_RUNNER_E2E_FIXTURE_FIRST_INCLUSIVE_MINUTES'] = str(intervals['inclusiveMinutes'])
            if args.fixture_phase in ('success', 'reconnect', 'recovered'):
                # The fixture train takes 20 minutes. A protected alarm may precede the journey's departure.
                route = evidence['effectiveSnapshot']['effectiveTransitRoute']
                first = next(s['rideTiming'] for s in route['segments'] if s['kind'] == 'SUBWAY')
                board = epoch + dt.timedelta(seconds=210 if args.fixture_phase == 'success' else 407)
                alight = board + dt.timedelta(minutes=20)
                if (dt.datetime.fromisoformat(first['predictedBoardingAt']) != board or
                        dt.datetime.fromisoformat(first['predictedArrivalAt']) != alight):
                    parser.error('First train clocks differ from the fixed station response and timetable')
                access_end = dt.datetime.fromisoformat(route['departureAt']) + dt.timedelta(seconds=111)
                fixture_expected['TEST_RUNNER_E2E_FIXTURE_FIRST_RIDE_MINUTES'] = str(
                    (int((alight - access_end).total_seconds()) + 59) // 60)
        if len(transfers) == 1:
            transfer = transfers[0]
            elapsed = dt.datetime.fromisoformat(transfer['boardingAt']) - dt.datetime.fromisoformat(transfer['previousArrivalAt'])
            wait = int(elapsed.total_seconds()) - transfer['walkingSeconds']
            if wait > 0:
                minutes, seconds = divmod(wait, 60)
                duration = ' '.join(part for part in (f'{minutes}분' if minutes else '', f'{seconds}초' if seconds else '') if part)
                fixture_expected['TEST_RUNNER_E2E_FIXTURE_TRANSFER_WAIT'] = f'환승 대기 약 {duration}'
        if args.fixture_phase == 'onward-delay':
            zone = dt.timezone(dt.timedelta(hours=9))
            clock_at = lambda seconds: (epoch + dt.timedelta(seconds=seconds)).astimezone(zone).strftime('%H:%M:%S')
            fixture_expected.update(
                TEST_RUNNER_E2E_FIXTURE_MINUTES='23',
                TEST_RUNNER_E2E_FIXTURE_FIRST_RIDE_TEXT=f'4012열차 · 첫 승차 실시간 반영 · {clock_at(210)} 승차역 열차 도착 예측 → {clock_at(413)} 하차 예측',
                TEST_RUNNER_E2E_FIXTURE_TRANSFER_RIDE_TEXT=f'2012열차 · 환승역 실시간 반영 · {clock_at(740)} 승차역 열차 도착 예측 → {clock_at(860)} 하차 예측',
                TEST_RUNNER_E2E_FIXTURE_THIRD_RIDE_TEXT=f'1014열차 · 시간표 · {clock_at(1080)} 승차 → {clock_at(1200)} 하차 예측',
                TEST_RUNNER_E2E_FIXTURE_ARRIVAL_CLOCK=clock_at(1371)[:5],
            )
        if args.fixture_phase == 'first-alighting-late':
            zone = dt.timezone(dt.timedelta(hours=9))
            clock_at = lambda seconds: (epoch + dt.timedelta(seconds=seconds)).astimezone(zone).strftime('%H:%M:%S')
            fixture_expected.update(
                TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK=clock_at(0)[:5],
                TEST_RUNNER_E2E_FIXTURE_MINUTES='31',
                TEST_RUNNER_E2E_FIXTURE_FIRST_RIDE_MINUTES='9',
                TEST_RUNNER_E2E_FIXTURE_FIRST_RIDE_TEXT=f'4012열차 · 승하차역 실시간 예측 · {clock_at(270)} 승차역 열차 도착 예측 → {clock_at(700)} 하차 예측',
                TEST_RUNNER_E2E_FIXTURE_TRANSFER_RIDE_TEXT=f'2014열차 · 시간표 · {clock_at(1300)} 승차 → {clock_at(1781)} 하차 예측',
                TEST_RUNNER_E2E_FIXTURE_ARRIVAL_CLOCK=clock_at(1952)[:5],
            )
        if args.fixture_phase == 'dwell-transfer':
            zone = dt.timezone(dt.timedelta(hours=9))
            clock_at = lambda seconds: (epoch + dt.timedelta(seconds=seconds)).astimezone(zone).strftime('%H:%M:%S')
            fixture_expected.update(
                TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK=clock_at(0)[:5],
                TEST_RUNNER_E2E_FIXTURE_MINUTES='44',
                TEST_RUNNER_E2E_FIXTURE_TRANSFER_RIDE_TEXT=f'2014열차 · 시간표 · {clock_at(2100)} 승차 → {clock_at(2581)} 하차 예측',
                TEST_RUNNER_E2E_FIXTURE_ARRIVAL_CLOCK=clock_at(2752)[:5],
            )
        if args.fixture_phase == 'early-transfer':
            fallback = args.fixture_first_timetable_alighting
            board, alight = [(epoch + dt.timedelta(seconds=offset)).astimezone(
                dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M:%S') for offset in (197, 800 if fallback else 700)]
            source = '승차역 실시간 · 하차역 시간표' if fallback else '승하차역 실시간 예측'
            fixture_expected['TEST_RUNNER_E2E_FIXTURE_MINUTES'] = '46' if fallback else '28'
            fixture_expected['TEST_RUNNER_E2E_FIXTURE_FIRST_RIDE_MINUTES'] = '12' if fallback else '10'
            fixture_expected['TEST_RUNNER_E2E_FIXTURE_FIRST_RIDE_TEXT'] = (
                f'4012열차 · {source} · {board} 승차역 열차 도착 예측 → {alight} 하차 예측')
        if args.fixture_phase == 'transfer-observed':
            for leg, board, alight in ((1, 210, 513), (3, 960, 1441)):
                for event, offset in (('BOARD', board), ('ALIGHT', alight)):
                    fixture_expected[f'TEST_RUNNER_E2E_RAIL_{event}_{leg}'] = (
                        epoch + dt.timedelta(seconds=offset)).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')
    elif args.fixture_phase == 'subminute-odsay':
        epoch = dt.datetime.fromisoformat(evidence['epoch'])
        zone = dt.timezone(dt.timedelta(hours=9))
        direct_bus = evidence.get('subminuteBus') is True
        fixture_expected = {
            'TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK': (epoch - dt.timedelta(seconds=9 if direct_bus else 35)).astimezone(zone).strftime('%H:%M'),
            'TEST_RUNNER_E2E_FIXTURE_ARRIVAL_CLOCK': (epoch + dt.timedelta(seconds=333 if direct_bus else 1080)).astimezone(zone).strftime('%H:%M'),
            'TEST_RUNNER_E2E_FIXTURE_MINUTES': '6' if direct_bus else '19',
        }
    elif args.fixture_phase == 'early-transfer-risk':
        estimated = dt.datetime.fromisoformat(evidence['targetArrivalAt']) - dt.timedelta(minutes=65)
        fixture_expected = {'TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK':
                            estimated.astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')}
    elif args.fixture_phase in ('unknown', 'planned-upstream-warning'):
        if args.fixture_phase == 'planned-upstream-warning' and (
                (evidence.get('plannedRouteUpdate') or {}).get('failure') != 'TRAIN_STILL_BEFORE_TRANSFER'
                or evidence.get('provisionalPrediction') is not None):
            parser.error('An upstream position must withhold the provisional arrival')
        fixture_expected = {'TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK': dt.datetime.fromisoformat(
            evidence['recommendedDepartureAt']).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M')}
    elif args.fixture_phase == 'late':
        seoul = dt.timezone(dt.timedelta(hours=9))
        fixture_expected = {'TEST_RUNNER_E2E_FIXTURE_ARRIVAL_CLOCK': dt.datetime.fromisoformat(
            evidence['predictedArrivalAt']).astimezone(seoul).strftime('%H:%M')}
    elif args.fixture_phase in ('departure-boundary', 'planned-postdeparture', 'planned-alighting', 'planned-first-alighting', 'reported-boarding'):
        prediction = evidence.get('provisionalPrediction') or {}
        allowed_bases = {
            'departure-boundary': ('LAST_ACCEPTED_PLAN',),
            'reported-boarding': ('OBSERVED_SERVICE_CONNECTION',),
        }.get(args.fixture_phase, ('MATCHED_TRAIN_REALTIME', 'MATCHED_RIDE_AND_ONWARD_TIMETABLE'))
        if prediction.get('basis') not in allowed_bases or not prediction.get('predictedArrivalAt'):
            parser.error('A verified post-departure plan is required')
        fixture_expected = {
            'TEST_RUNNER_E2E_FIXTURE_DEPARTURE_CLOCK': dt.datetime.fromisoformat(evidence['recommendedDepartureAt']).astimezone(
                dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M'),
            'TEST_RUNNER_E2E_FIXTURE_PROVISIONAL_CLOCK': dt.datetime.fromisoformat(prediction['predictedArrivalAt']).astimezone(
                dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M'),
        }
        if args.fixture_phase == 'reported-boarding':
            onward = [leg for leg in prediction['effectiveTransitRoute']['segments'] if leg['kind'] == 'SUBWAY'][-1]
            timing = onward['rideTiming']
            board, alight = [dt.datetime.fromisoformat(timing[key]).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M:%S')
                              for key in ('predictedBoardingAt', 'predictedArrivalAt')]
            fixture_expected.update(TEST_RUNNER_E2E_FIXTURE_TRANSFER_RIDE_TEXT=
                f'3202열차 · {board} 승차역 도착 관측 → {alight} 하차 예측',
                TEST_RUNNER_E2E_RAIL_BOARD_3=board[:5], TEST_RUNNER_E2E_RAIL_ALIGHT_3=alight[:5])
        if args.fixture_phase == 'planned-first-alighting':
            epoch = dt.datetime.fromisoformat(evidence['epoch'])
            clock_at = lambda s: (epoch + dt.timedelta(seconds=s)).astimezone(dt.timezone(dt.timedelta(hours=9))).strftime('%H:%M:%S')
            reported = evidence.get('reportedFirstAlighting') is True
            recovered = evidence.get('previousUpstreamWarningAt') is not None
            first_alighting = (dt.datetime.fromisoformat(evidence['evaluatedAt']) - epoch).total_seconds() - 30 if reported else 700
            if recovered:
                first_alighting = (dt.datetime.fromisoformat(evidence['evaluatedAt']) - epoch).total_seconds() + 120
            onward_boarding = 1700 if recovered else 1450 if reported else 1300
            onward_alighting = onward_boarding + 481
            first_ride = (f'4012열차 · {clock_at(210)} 승차역 열차 도착 계획 → {clock_at(first_alighting)} 하차역 도착 보고'
                          if reported else f'4012열차 · 하차역 실시간 · 승차 계획 유지 · {clock_at(210)} 승차역 열차 도착 계획 → {clock_at(first_alighting)} 하차 예측')
            wait_minutes, wait_seconds = divmod(int(onward_boarding - first_alighting - 243 + 0.5), 60)
            wait = ' '.join(value for value in (f'{wait_minutes}분' if wait_minutes else '', f'{wait_seconds}초' if wait_seconds else '') if value)
            fixture_expected.update(
                TEST_RUNNER_E2E_FIXTURE_FIRST_RIDE_TEXT=first_ride,
                TEST_RUNNER_E2E_FIXTURE_TRANSFER_RIDE_TEXT=f'2014열차 · 시간표 · {clock_at(onward_boarding)} 승차 → {clock_at(onward_alighting)} 하차 예측',
                TEST_RUNNER_E2E_FIXTURE_TRANSFER_WAIT='환승 대기 약 ' + wait,
                TEST_RUNNER_E2E_FIXTURE_FIRST_ALIGHTED='1' if reported else '0',
            )
            for leg, board, alight in ((1, 210, first_alighting), (3, onward_boarding, onward_alighting)):
                fixture_expected[f'TEST_RUNNER_E2E_RAIL_BOARD_{leg}'] = clock_at(board)[:5]
                fixture_expected[f'TEST_RUNNER_E2E_RAIL_ALIGHT_{leg}'] = clock_at(alight)[:5]

elif args.fixture_evidence is not None:
    parser.error('Fixture evidence is only valid for an isolated fixture phase')
if args.expected_diagnostic is not None and args.only not in ('testVerifyTimetableEtaPresentation', 'testVerifyCurrentTimetableEtaPresentation'):
    parser.error('Expected diagnostic is only valid for its scoped UI assertion')
if args.device != APPROVED_DEVICE:
    parser.error('This recovery run is restricted to the approved dedicated simulator')
if args.only == 'testVerifyIsolatedBusArrivalReplay' and (
        args.api_base != PRIVATE_API_BASE or args.title != 'ETA E2E bus arrival replay' or args.allow_save
        or args.real_isolated):
    parser.error('Bus arrival replay requires the private read-only H2 fixture')
if not args.title.startswith('ETA E2E '):
    parser.error('Only synthetic ETA E2E titles are supported')
target = dt.datetime.fromisoformat(args.target_arrival)
if target.tzinfo is None or target.utcoffset() != dt.timedelta(hours=9):
    parser.error('Target arrival must explicitly use Asia/Seoul offset +09:00')
if args.only != 'testInspectEtaJourney' and target <= dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=3):
    parser.error('Target arrival is too close or already past; do not create a stale comparison')
if args.only in SAVE_METHODS and not args.allow_save:
    parser.error('Final UI save requires --allow-save')
if args.allow_save and args.only not in SAVE_METHODS and not timetable_save:
    parser.error('--allow-save is valid only for the final UI save method')
if args.inspect_odsay_after_login and (args.only != 'testLoginDedicatedEtaAccount' or args.schedule_id != 363):
    parser.error('Combined read-only search requires explicit login and schedule 363')
if args.assert_quota_failure and not args.inspect_odsay_after_login:
    parser.error('Quota assertion requires the scoped provider-search journey')
if args.inspect_tmap_after_login and (args.only != 'testLoginDedicatedEtaAccount' or args.schedule_id != 363):
    parser.error('TMAP search follow-up requires explicit login and schedule 363')
if args.inspect_tmap_after_login and args.inspect_odsay_after_login:
    parser.error('A single run must select exactly one provider-search follow-up')
if args.existing_title is not None or args.schedule_id is not None:
    titles = ('ETA E2E 1004 0030', 'ETA E2E 1004 transfer') + (('ETA E2E isolated fixture',) if args.api_base in (PRIVATE_API_BASE, QUOTA_ALTERNATE_API_BASE) else ())
    if args.real_isolated:
        titles = ('ETA E2E real isolated fixture',)
    real_comparison_edit = (args.only == 'testRescheduleNaverComparisonJourney' and
        args.api_base == 'http://127.0.0.1:5522' and
        (args.schedule_id, args.existing_title, args.title) in (
            (364, 'ETA E2E NAVER 1007 01', 'ETA E2E NAVER 1007 01'),
            (367, 'ETA E2E NAVER 1007 04', 'ETA E2E NAVER 1007 04')))
    if not real_comparison_edit and not unlocated_route_test and (args.schedule_id != 363 or args.existing_title not in titles):
        parser.error('Existing-schedule operations are restricted to the observed synthetic schedule 363')

# CoreSimulator may stop responding under host pressure. Fail before any app writes
# instead of leaving an unbounded device discovery process behind.
devices = json.loads(subprocess.check_output(['xcrun', 'simctl', 'list', 'devices', 'booted', '-j'], timeout=30))
selected = [d for group in devices['devices'].values() for d in group if d['udid'] == args.device]
if len(selected) != 1 or selected[0]['state'] != 'Booted' or selected[0]['name'] != APPROVED_DEVICE_NAME:
    raise SystemExit('The approved simulator is not booted with the expected identity')
subprocess.run(['xcrun', 'simctl', 'get_app_container', args.device, 'com.anonymous.nolatefe', 'app'],
               check=True, stdout=subprocess.DEVNULL, timeout=30)
private_fixture = args.api_base in (PRIVATE_API_BASE, INCIDENT_API_BASE, QUOTA_ALTERNATE_API_BASE) and not args.real_isolated
if private_fixture:
    require_memory_fixture_api(args.api_base)
else:
    with urllib.request.urlopen(args.api_base + '/health/readiness', timeout=5) as response:
        if response.status != 200 or json.loads(response.read()).get('status') != 'UP':
            raise SystemExit('Local backend is not ready; no UI writes attempted')
        if args.real_isolated and response.headers.get('X-NoLate-Eta-Real-Isolation') != 'h2-real-providers':
            raise SystemExit('Real-isolated marker missing; refuse an unknown or mock server')

args.output.mkdir(mode=0o700, parents=True, exist_ok=False)
env = os.environ.copy()
env.update({
    'TEST_RUNNER_E2E_DEVICE_ID': args.device,
    'TEST_RUNNER_E2E_MEMBER_ID': '296',
    'TEST_RUNNER_E2E_ETA_TITLE': args.title,
    'TEST_RUNNER_E2E_ETA_TARGET_ISO8601': args.target_arrival,
    'TEST_RUNNER_E2E_ALLOW_SAVE': '1' if args.allow_save else '0',
    'TEST_RUNNER_E2E_DATED_TIMETABLE_SAVE': '1' if timetable_save else '0',
    'TEST_RUNNER_E2E_EXISTING_TITLE': args.existing_title or '',
    'TEST_RUNNER_E2E_SCHEDULE_ID': str(args.schedule_id or ''),
    'TEST_RUNNER_E2E_RESTART_ONLY': '1' if args.only == 'testRestartDedicatedEtaApp' else '0',
    'TEST_RUNNER_E2E_LOGIN_FOLLOWUP_ODSAY': '1' if args.inspect_odsay_after_login else '0',
    'TEST_RUNNER_E2E_ASSERT_QUOTA_FAILURE': '1' if args.assert_quota_failure else '0',
    'TEST_RUNNER_E2E_LOGIN_FOLLOWUP_TMAP': '1' if args.inspect_tmap_after_login else '0',
    'TEST_RUNNER_E2E_EXPECTED_DIAGNOSTIC': args.expected_diagnostic or '',
    'TEST_RUNNER_E2E_FIXTURE_PHASE': args.fixture_phase or ('contract-save' if private_target_save or natural_ui or quota_ui else ''),
    'TEST_RUNNER_E2E_PRIVATE_TARGET_SAVE': '1' if private_target_save else '0',
    'TEST_RUNNER_E2E_PRIVATE_NOTICE': '1' if private_notice else '0',
    'TEST_RUNNER_E2E_PRIVATE_CREATE': '1' if private_create else '0',
    'TEST_RUNNER_E2E_PRIVATE_LOGIN': '1' if (private_fixture or args.real_isolated) and args.only == 'testLoginDedicatedEtaAccount' else '0',
    'TEST_RUNNER_E2E_NATURAL_UI': '1' if natural_ui else '0',
    'TEST_RUNNER_E2E_CREATE_DRIVING': '1' if args.create_driving else '0',
    'TEST_RUNNER_E2E_REAL_AUTOMATIC': '1' if args.real_automatic else '0',
})
env.update(fixture_expected)
env.update(native_expected)
env.update(real_expected)
env.update(quota_expected)
if args.only == 'testVerifyIsolatedOdsayTimetableSelection':
    env['TEST_RUNNER_E2E_REAL_ISOLATED'] = '1'
if args.only == 'testLoginDedicatedEtaAccount':
    if args.credentials is None:
        parser.error('Explicit synthetic credentials are required for UI login')
    fixture = json.loads(args.credentials.read_text())
    if fixture.get('memberId') != 296 or not fixture.get('email', '').endswith('@example.test'):
        raise SystemExit('Credentials do not match the approved synthetic member')
    env.update({'TEST_RUNNER_E2E_LOGIN_ONLY': '1',
                'TEST_RUNNER_E2E_EMAIL': fixture['email'],
                'TEST_RUNNER_E2E_PASSWORD': fixture['password']})
elif args.credentials is not None:
    parser.error('Credentials may only be passed to the explicit UI login method')
test_source = Path(__file__).resolve().parent
build_options = ['-project', str(test_source / 'NoLateE2E.xcodeproj'), '-scheme', 'NoLateE2E',
                 '-derivedDataPath', str(DERIVED_DATA)]
test_action = 'test'
if args.prebuilt_xctestrun is not None:
    try:
        run_file = pinned_xctestrun(args.prebuilt_xctestrun)
    except (OSError, ValueError):
        parser.error('Build the pinned NoLateE2E simulator runner from the current test sources first')
    build_options = ['-xctestrun', str(run_file)]
    test_action = 'test-without-building'
command = [
    'xcodebuild', *build_options, '-destination', 'platform=iOS Simulator,id=' + args.device,
    '-parallel-testing-enabled', 'NO',
    # Scoped UI attachments already preserve failures. A full simulator sysdiagnose can
    # block the next dedicated run for ten minutes without adding ETA-specific evidence.
    '-collect-test-diagnostics', 'never',
    '-resultBundlePath', str(args.output / 'result.xcresult'),
    '-only-testing:NoLateE2ETests/NoLateEtaJourneyE2ETests/' + args.only,
    test_action,
]
metadata = {'device': args.device, 'memberScope': 296, 'method': args.only,
            'title': args.title, 'targetArrival': args.target_arrival,
            'startedAt': dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).isoformat(),
            'allowSave': args.allow_save, 'apiBase': args.api_base, 'fixturePhase': args.fixture_phase,
            'privateTargetSave': private_target_save}
metadata['nativeMode'] = args.native_mode
metadata['realIsolated'] = args.real_isolated
metadata['nativeTriggerAt'] = native_expected.get('TEST_RUNNER_E2E_NATIVE_TRIGGER')
metadata['xcodeAction'] = test_action
(args.output / 'metadata.json').write_text(json.dumps(metadata, indent=2) + '\n')
if native_with_fixture:
    # Login already opened this isolated app. Keep the short bus forecast valid through both reads.
    subprocess.run(['xcrun', 'simctl', 'openurl', args.device, 'nolate://schedule/363'], check=True, timeout=10)
elif args.fixture_phase or private_target_save or natural_ui or quota_ui:
    navigation = command.copy()
    navigation[navigation.index('-resultBundlePath') + 1] = str(args.output / 'navigation-reset.xcresult')
    navigation[-2] = '-only-testing:NoLateE2ETests/NoLateEtaJourneyE2ETests/testResetIsolatedEtaNavigation'
    with (args.output / 'navigation-reset.log').open('w') as log:
        reset = subprocess.run(navigation, env=env, stdout=log, stderr=subprocess.STDOUT)
    if reset.returncode:
        raise SystemExit('Private navigation reset failed; inspect its result bundle')
    if args.only != 'testVerifyIsolatedCalendarDepartureSummary':
        subprocess.run(['xcrun', 'simctl', 'openurl', args.device, 'nolate://schedule/363'], check=True)
elif args.real_isolated and (
        (args.only == 'testVerifyIsolatedOdsayTimetableSelection'
         and env.get('TEST_RUNNER_E2E_SEOLLEUNG_ACCESS') == '1')
        or (mixed and args.only in PLANNED_REAL_METHODS)
        or (args.real_automatic and args.only == 'testVerifyIsolatedRealProviderEta')):
    # An accepted observation has a short lifetime. Open the normal detail route
    # without relying on the calendar mode or scrolling to the synthetic event.
    subprocess.run(['xcrun', 'simctl', 'openurl', args.device, 'nolate://schedule/363'], check=True)
run_log = args.output / 'run.log'
with run_log.open('w') as log:
    if native_with_fixture:
        with subprocess.Popen(command, env=env, stdout=log, stderr=subprocess.STDOUT) as child:
            try:
                deadline = dt.datetime.fromisoformat(native_expected['TEST_RUNNER_E2E_NATIVE_TRIGGER']) - dt.timedelta(seconds=5)
                while child.poll() is None and dt.datetime.now(dt.timezone.utc) < deadline:
                    if 'ETA_ISOLATED_SUBMINUTE_ODSAY_UI_VERIFIED:' in run_log.read_text():
                        subprocess.run(['xcrun', 'simctl', 'openurl', args.device, 'nolate://internal/eta-alarm-verification'],
                                       check=True, timeout=10)
                        break
                    time.sleep(0.25)
                result = subprocess.CompletedProcess(command, child.wait(timeout=40))
            finally:
                if child.poll() is None:
                    child.terminate()
    else:
        result = subprocess.run(command, env=env, stdout=log, stderr=subprocess.STDOUT)
if result.returncode == 0 and natural_ui:
    # Freeze the real GET response before the following UI edit invalidates this generation.
    public_path = path.parent / 'success-status.json'
    response_bytes = public_path.read_bytes()
    public = json.loads(response_bytes)
    if (public.get('scheduleId') != 363 or public.get('source') != 'LIVE_PROVIDER' or public.get('stale') is not False
            or dt.datetime.fromisoformat(public['recommendedDepartureAt']) != departure
            or dt.datetime.fromisoformat(public['predictedArrivalAt']) != predicted):
        raise SystemExit('The captured public API response does not match the visible natural result')
    (path.parent / 'natural-recovered-status.json').write_bytes(response_bytes)
if result.returncode == 0 and args.fixture_phase == 'success' and evidence.get('successfulUiCreateCount') == 1 and evidence.get('successfulUiSaveCount') == 0:
    # Each stage may later change the same synthetic schedule; retain its public evidence immutably.
    source = evidence_path.parent / 'success-status.json'
    (evidence_path.parent / 'created-success-status.json').write_bytes(source.read_bytes())
print(json.dumps({'exitCode': result.returncode, 'results': str(args.output), 'method': args.only}))
raise SystemExit(result.returncode)
