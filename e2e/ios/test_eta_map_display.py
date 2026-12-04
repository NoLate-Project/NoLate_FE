"""Synthetic display-comparison regressions, not a live map accuracy result."""
import copy
import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('map_display', Path(__file__).with_name('verify-eta-map-display.py'))
verifier = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verifier)


class MapDisplayTest(unittest.TestCase):
    def setUp(self):
        evidence = Path(__file__).parents[1] / 'evidence/2026-10-12-odsay-live-and-expiry'
        self.worker = json.loads((evidence / 'evaluation-2.json').read_text())
        self.public = json.loads((evidence / 'ui-status-2.json').read_text())
        self.worker['requestedCoordinates'] = {
            'origin': {'lat': 37.65636195, 'lng': 127.06342739},
            'destination': {'lat': 37.48426844, 'lng': 126.92977778}}
        self.map = {'provider': 'NAVER_MAP_PUBLIC_UI', 'mocked': False, 'queryMode': 'DEPART_AT',
            'requestedCoordinates': copy.deepcopy(self.worker['requestedCoordinates']),
            'requestedDepartureAt': '2026-10-12T21:16:00+09:00',
            'observedAt': '2026-10-12T21:15:00+09:00',
            'suggestedDepartureAt': '2026-10-12T21:16:00+09:00',
            'displayedArrivalAt': '2026-10-12T22:25:00+09:00',
            'arrivalClockRounding': 'UNKNOWN', 'snapshotEvidence': 'SYNTHETIC_TEST_ONLY',
            'rides': [
                {'kind': 'SUBWAY', 'line': 'LINE_4', 'fromName': '노원', 'toName': '사당',
                 'displayedBoardingAt': '2026-10-12T21:19:00+09:00', 'visibleTerminal': '오이도행'},
                {'kind': 'SUBWAY', 'line': 'LINE_2', 'fromName': '사당', 'toName': '신림',
                 'displayedBoardingAt': '2026-10-12T22:16:00+09:00', 'visibleTerminal': '내선순환행'}],
            'visibleEvidenceLabels': ['오늘 오후 09:16 출발', '도착 22:25 주소', '21:19오이도행', '22:16내선순환행']}

    def test_visible_gap_does_not_claim_train_platform_or_actual_accuracy(self):
        result = verifier.compare(self.worker, self.public, self.map)
        self.assertEqual(result['result'], 'DISPLAY_COMPARED')
        self.assertEqual(result['nominalArrivalDeltaSeconds'], 0)
        self.assertTrue(result['nominalDisplayGapWithinTwoMinutes'])
        self.assertEqual(result['appWalkingSeconds'], [60, 180, 60])
        for key in ('sameTrainIdentityVerified', 'stationPlatformWalkingCoverageVerified',
                    'mapAccuracyWithinTwoMinutesVerified', 'actualTripAccuracyVerified'):
            self.assertFalse(result[key])

    def test_protected_alarm_clock_is_not_the_comparison_departure(self):
        self.worker['recommendedDepartureAt'] = '2026-10-12T20:50:00+09:00'
        self.assertEqual(verifier.compare(self.worker, self.public, self.map)['result'], 'DISPLAY_COMPARED')
        self.worker['comparisonRequestedDepartureAt'] = '2026-10-12T21:17:00+09:00'
        self.assertIn('ORIGINAL_COMPARISON_DEPARTURE_MISMATCH',
                      verifier.compare(self.worker, self.public, self.map)['exclusionReasons'])

    def test_readiness_uses_only_an_unambiguous_trace_of_the_selected_train_and_departure(self):
        route = self.worker['effectiveSnapshot']['effectiveTransitRoute']
        first = next(segment['rideTiming']['timetable'] for segment in route['segments']
                     if segment['kind'] == 'SUBWAY')
        trace = {
            'kind': 'SELECTION', 'departureAt': route['departureAt'], 'evaluatedAt': self.worker['evaluatedAt'],
            'readyAt': '2026-10-12T21:18:00+09:00', 'expectedTrainNumber': first['trainNumber'],
            'scheduledBoardingAt': first['boardingAt'],
        }
        wrong_train = {**trace, 'expectedTrainNumber': 'unselected', 'readyAt': '2026-10-12T21:27:00+09:00'}
        self.worker['firstBoardingSelectionTrace'] = {'events': [trace, wrong_train]}
        result = verifier.first_boarding_readiness(self.worker, route, self.map['rides'][0]['displayedBoardingAt'])
        self.assertEqual(result['accessWalkSeconds'], 60)
        self.assertEqual(result['boardingMarginSeconds'], 60)
        self.assertEqual(result['appReadyMinusMapDisplayedBoardingSeconds'], -60)
        self.assertFalse(result['mapVehicleDoorClosingTimeVerified'])
        self.worker['firstBoardingSelectionTrace']['events'].append({**trace, 'readyAt': '2026-10-12T21:18:10+09:00'})
        self.assertIsNone(verifier.first_boarding_readiness(self.worker, route, self.map['rides'][0]['displayedBoardingAt']))

    def test_map_departure_suggestion_after_the_request_is_reference_only(self):
        self.map['suggestedDepartureAt'] = '2026-10-12T21:17:00+09:00'
        self.map['routeEvidenceLabel'] = '69분 오후 10:25 도착 도보 1분 4호선지하철 48분 도보 3분 2호선지하철 7분 도보 1분 상세보기'
        snapshot = self.public_rail_snapshot(self.map) + '\n' + '\n'.join(self.map['visibleEvidenceLabels'])
        with self.assertRaisesRegex(ValueError, 'suggested door departure'):
            verifier.public_rail_point_request(self.map, snapshot, departure=verifier.instant(self.map['requestedDepartureAt']),
                                               now=verifier.instant(self.map['observedAt']))
        result = verifier.compare(self.worker, self.public, self.map, snapshot)
        self.assertEqual(result['result'], 'INPUTS_NOT_MATCHED')
        self.assertIn('DISPLAYED_DOOR_DEPARTURE_DIFFERS', result['exclusionReasons'])
        self.assertIsNone(result['nominalDisplayGapWithinTwoMinutes'])

    def public_rail_snapshot(self, display, *, origin_x='14144636.035502888', alight='사당'):
        url = f'https://map.naver.com/p/directions/{origin_x},4530994.374320928,origin,,/14129758.22897297,4506824.249386212,destination,,/-/transit/0'
        return '\n'.join([f'- Page URL: {url}',
            f'- button "{display["routeEvidenceLabel"]}" [expanded]',
            '- button "다른 경로 상세보기"',
            '- \'button "4호선지하철 48분 4호선노원역 승차 파노라마 보기 21:19오이도행"\'',
            f'- \'button "도보 3분 {alight}역 하차 파노라마 보기"\'',
            '- \'button "2호선지하철 7분 2호선사당역 승차 파노라마 보기 22:16내선순환행"\'',
            '- \'button "신림역 하차 파노라마 보기"\''])

    def test_separate_public_proof_of_numeric_pins_walk_stages_and_boarding_minutes(self):
        self.map['routeEvidenceLabel'] = '69분 오후 10:25 도착 도보 1분 4호선지하철 48분 도보 3분 2호선지하철 7분 도보 1분 상세보기'
        snapshot = self.public_rail_snapshot(self.map)
        result = verifier.compare(self.worker, self.public, self.map, snapshot)
        self.assertEqual(result['publicMapAddressPoints'], 'MATCHED_PUBLIC_NUMERIC_POINTS')
        self.assertEqual(result['naverVisibleComponents']['visibleWalkingMinutes'], {'access': 1, 'transfers': [3], 'egress': 1})
        self.assertTrue(result['publicRailTimingEvidence']['sameVisibleInputsAndRideMinutes'])
        self.assertFalse(result['sameTrainIdentityVerified'])
        self.assertFalse(result['stationPlatformWalkingCoverageVerified'])
        different_point = verifier.compare(self.worker, self.public, self.map,
            self.public_rail_snapshot(self.map, origin_x='14144637.035502888'))
        self.assertIn('PUBLIC_MAP_ADDRESS_POINTS_MISMATCH', different_point['exclusionReasons'])
        alias = self.public_rail_snapshot(self.map, origin_x='3zlfnI')
        self.assertEqual(verifier.compare(self.worker, self.public, self.map, alias)['publicMapAddressPoints'], 'UNVERIFIED')
        wrong_alighting = verifier.compare(self.worker, self.public, self.map, self.public_rail_snapshot(self.map, alight='동작'))
        self.assertIn('SELECTED_PUBLIC_RAIL_DETAIL_UNVERIFIED', wrong_alighting['publicRailTimingEvidence']['exclusionReasons'])

    def test_rail_diagnostics_keep_unshown_walking_and_different_boarding_out_of_the_matched_sample(self):
        self.map['routeEvidenceLabel'] = '69분 오후 10:25 도착 4호선지하철 48분 도보 3분 2호선지하철 7분 상세보기'
        self.map['rides'][0]['displayedBoardingAt'] = '2026-10-12T21:17:00+09:00'
        snapshot = self.public_rail_snapshot(self.map).replace('21:19오이도행', '21:17오이도행')
        diagnostic = verifier.compare(self.worker, self.public, self.map, snapshot)['publicRailTimingEvidence']
        self.assertTrue(diagnostic['selectedPublicRideDetailVerified'])
        self.assertEqual(diagnostic['exclusionReasons'], [
            'DOOR_OR_TRANSFER_WALKING_NOT_FULLY_DISPLAYED', 'RIDE_BOARDING_CLOCKS_DIFFER'])
        self.assertEqual(diagnostic['boardingClockComparisons'][0]['appClockMinusMapDisplayedSeconds'], 145)

    def test_same_visible_minutes_still_exclude_a_different_station_entrance(self):
        self.map['routeEvidenceLabel'] = '69분 오후 10:25 도착 도보 1분 4호선지하철 48분 도보 3분 2호선지하철 7분 도보 1분 상세보기'
        snapshot = self.public_rail_snapshot(self.map) + '\n' + '\n'.join([
            '- button "도보 1분 21:16 출발 공개출발점 노원역 2 번출구까지 도보 80m"',
            '- button "도보 1분 신림역 하차 신림역 2 번출구에서 도보 81m"',
        ])
        route = self.worker['effectiveSnapshot']['effectiveTransitRoute']
        legs = [{'mode': leg['kind'], 'from': leg.get('fromName'), 'to': leg.get('toName')}
                for leg in route['segments']]
        legs[1]['boardingStationExit'] = {'number': '3'}
        legs[-2]['alightingStationExit'] = {'number': '2'}
        event = dict(provider=route['provider'], departureAt=route['departureAt'], arrivalAt=route['arrivalAt'], legs=legs)
        self.worker['journeyTimingTrace'] = {'classification': 'PASSIVE_REAL_JOURNEY_TIMING_TRACE',
            'additionalHttpCalls': 0, 'responseModified': False, 'events': [event]}

        outcome = verifier.compare(self.worker, self.public, self.map, snapshot)
        self.assertEqual(outcome['nominalArrivalDeltaSeconds'], 0)
        self.assertFalse(outcome['publicRailTimingEvidence']['sameConditionDisplaySample'])
        self.assertIsNone(outcome['publicRailTimingEvidence']['sameConditionArrivalDeltaSeconds'])
        self.assertIn('RAIL_ACCESS_EXIT_DIFFERS', outcome['publicRailTimingEvidence']['sameConditionExclusionReasons'])

        legs[1]['boardingStationExit']['number'] = '2'
        matched = verifier.compare(self.worker, self.public, self.map, snapshot)['publicRailTimingEvidence']
        self.assertTrue(matched['sameConditionDisplaySample'])
        self.assertEqual(matched['sameConditionArrivalDeltaSeconds'], 0)

        express = snapshot.replace('4호선노원역 승차', '4호선(급)노원역 승차')
        service_mismatch = verifier.compare(self.worker, self.public, self.map, express)['publicRailTimingEvidence']
        self.assertTrue(service_mismatch['selectedPublicRideDetailVerified'])
        self.assertEqual(service_mismatch['naverDisplayedServiceClasses'], ['EXPRESS', 'LOCAL'])
        self.assertIn('RAIL_SERVICE_CLASS_DIFFERS', service_mismatch['sameConditionExclusionReasons'])
        self.assertIsNone(service_mismatch['sameConditionArrivalDeltaSeconds'])
        first_table = route['segments'][1]['rideTiming']['timetable']
        first_table['serviceClass'] = 'EXPRESS'
        both_express = verifier.compare_inputs(self.worker, route, self.map, express)['publicRailTimingEvidence']
        self.assertTrue(both_express['sameConditionDisplaySample'])
        first_table['serviceClass'] = 'LOCAL'

        longer_walk = self.map['routeEvidenceLabel'].replace('도보 1분 4호선', '도보 8분 4호선')
        changed = {**self.map, 'routeEvidenceLabel': longer_walk}
        longer = verifier.compare(self.worker, self.public, changed,
                                  snapshot.replace(self.map['routeEvidenceLabel'], longer_walk))['publicRailTimingEvidence']
        self.assertIn('DISPLAYED_WALK_MINUTES_DIFFER', longer['sameConditionExclusionReasons'])
        self.assertIsNone(longer['sameConditionArrivalDeltaSeconds'])

        self.worker['journeyTimingTrace']['events'].append({**event, 'legs': copy.deepcopy(legs)})
        legs[1]['boardingStationExit']['number'] = '3'
        ambiguous = verifier.compare(self.worker, self.public, self.map, snapshot)['publicRailTimingEvidence']
        self.assertIn('RAIL_ENDPOINT_EXITS_UNVERIFIED', ambiguous['sameConditionExclusionReasons'])

    def test_preflight_requires_public_pins_fresh_capture_and_all_walks_before_provider_calls(self):
        self.map['routeEvidenceLabel'] = '69분 오후 10:25 도착 도보 1분 4호선지하철 48분 도보 3분 2호선지하철 7분 도보 1분 상세보기'
        snapshot = self.public_rail_snapshot(self.map)
        snapshot += '\n' + '\n'.join(self.map['visibleEvidenceLabels'])
        departure = verifier.instant(self.map['requestedDepartureAt'])
        now = verifier.instant(self.map['observedAt'])
        request = verifier.public_rail_point_request(self.map, snapshot, departure=departure, now=now)
        self.assertEqual(request['coordinates'], self.worker['requestedCoordinates'])
        self.assertEqual(request['firstBoardingStation'], '노원')
        with self.assertRaisesRegex(ValueError, 'departure minute without seconds'):
            verifier.verify_snapshot(dict(self.map, requestedDepartureAt='2026-10-12T21:16:01+09:00'), snapshot)
        for invalid in (snapshot.replace('도보 1분 상세보기', '상세보기'), snapshot.replace('14144636.035502888', '14144637.0')):
            with self.assertRaises(ValueError):
                verifier.public_rail_point_request(self.map, invalid, departure=departure, now=now)
        without_access = copy.deepcopy(self.map)
        without_access['routeEvidenceLabel'] = self.map['routeEvidenceLabel'].replace('도보 1분 4호선', '4호선')
        with self.assertRaisesRegex(ValueError, 'both endpoint walks'):
            verifier.public_rail_point_request(without_access,
                snapshot.replace(self.map['routeEvidenceLabel'], without_access['routeEvidenceLabel']), departure=departure, now=now)

        short = copy.deepcopy(self.map)
        short['rides'][0]['fromName'] = '동작'
        short_snapshot = snapshot.replace('4호선노원역', '4호선동작역')
        self.assertEqual(verifier.public_rail_point_request(short, short_snapshot, departure=departure, now=now)['firstBoardingStation'], '동작')

    def mixed(self, bus_first=False):
        worker, public, display = copy.deepcopy(self.worker), copy.deepcopy(self.public), copy.deepcopy(self.map)
        snapshot = worker['effectiveSnapshot']
        route = snapshot['effectiveTransitRoute']
        route['provider'] = 'odsay'
        index = 0 if bus_first else 1
        segment = [seg for seg in route['segments'] if seg['kind'] != 'WALK'][index]
        rail_timing = segment.pop('rideTiming')
        segment.update(kind='BUS', lineName='461', fromName='대림초등학교', toName='신림동별빛거리입구',
                       busRidePrediction={'boardingAt': rail_timing['predictedBoardingAt'],
                                          'alightingAt': rail_timing['predictedArrivalAt']})
        service = {'routeId': '100100585', 'direction': '남쪽', 'vehicleKey': 'a' * 64,
                   'boarding': {'stationId': '100000111', 'arsId': '01011', 'order': 75},
                   'alighting': {'stationId': '100000222', 'arsId': '01012', 'order': 76}}
        snapshot['lastAcceptedSeoulBusJourney'] = {'routeIdentity': route['identity'], 'departureAt': route['departureAt'],
                                                 'rides': [{'sequence': segment['sequence'], 'service': service}]}
        public.update(effectiveTransitRoute=copy.deepcopy(route), confidence='MEDIUM')
        display['rides'][index] = {'kind': 'BUS', 'line': '461', 'fromName': segment['fromName'], 'toName': segment['toName']}
        bus_label = '간선 대림초등학교 461 하차 신림동별빛거리입구'
        rail_label = '지하철 2호선 사당역' if bus_first else '지하철 4호선 노원역'
        route = f'{bus_label} {rail_label}' if bus_first else f'{rail_label} {bus_label}'
        chips = '간선버스 9분 도보 3분 2호선지하철 48분' if bus_first else '4호선지하철 48분 도보 3분 간선버스 9분'
        display['routeEvidenceLabel'] = f'1시간09분 오후 10:25 도착 도보 1분 {chips} 도보 2분 {route} 상세보기'
        display['visibleEvidenceLabels'] = [display['visibleEvidenceLabels'][0], display['routeEvidenceLabel'],
                                           display['visibleEvidenceLabels'][3 if bus_first else 2]]
        return worker, public, display

    def test_mixed_display_supports_the_actual_medium_confidence_and_missing_bus_clock(self):
        for bus_first in (False, True):
            with self.subTest(bus_first=bus_first):
                worker, public, display = self.mixed(bus_first)
                verifier.verify_snapshot(display, '\n'.join(display['visibleEvidenceLabels']))
                result = verifier.compare(worker, public, display)
                self.assertEqual(result['result'], 'DISPLAY_COMPARED')
                self.assertEqual(result['nominalArrivalDeltaSeconds'], 0)
                self.assertIsNone(result['naverVisibleBoardingClocks'][0 if bus_first else 1])
                self.assertEqual(result['appBusRides'][0]['routeId'], '100100585')
                self.assertFalse(result['visibleBusStopArsVerified'])
                self.assertFalse(result['sameBusVehicleIdentityVerified'])
                self.assertFalse(result['stationPlatformWalkingCoverageVerified'])
                self.assertNotIn('vehicleKey', json.dumps(result))
                self.assertEqual(result['naverVisibleComponents']['visibleWalkingMinutes'], {'access': 1, 'transfers': [3], 'egress': 2})
                self.assertEqual(result['naverVisibleComponents']['unallocatedDisplayedMinutes'], 6)
                self.assertEqual(len(result['appTimingComponents']['rideSeconds']), 2)

    def test_mixed_display_does_not_infer_an_unlisted_walk_or_an_unverified_bus_occurrence(self):
        worker, public, display = self.mixed()
        display['routeEvidenceLabel'] = display['routeEvidenceLabel'].replace('도보 2분 ', '')
        display['visibleEvidenceLabels'][1] = display['routeEvidenceLabel']
        display['rides'][1].update(fromArs='01011', toArs='01012', fromArsLabel='대림초등학교 ARS 01011',
                                  toArsLabel='신림동별빛거리입구 ARS 01012')
        snapshot = '\n'.join([*display['visibleEvidenceLabels'], '대림초등학교 ARS 01011', '신림동별빛거리입구 ARS 01012'])
        verifier.verify_snapshot(display, snapshot)
        result = verifier.compare(worker, public, display)
        self.assertTrue(result['visibleBusStopArsVerified'])
        self.assertFalse(result['busStopOccurrencesVerified'])
        self.assertIsNone(result['naverVisibleComponents']['visibleWalkingMinutes']['egress'])
        self.assertIsNone(result['naverVisibleComponents']['unallocatedDisplayedMinutes'])

    def test_mixed_display_rejects_a_different_bus_stop_or_bus_route(self):
        worker, public, display = self.mixed()
        self.assertEqual(verifier.compare(worker, public, display)['result'], 'DISPLAY_COMPARED')
        for key, value in [('line', '506'), ('toName', '다른 정류장')]:
            changed = copy.deepcopy(display)
            changed['rides'][1][key] = value
            self.assertIn('VISIBLE_ROUTE_MISMATCH', verifier.compare(worker, public, changed)['exclusionReasons'])
        display['rides'][1]['toArs'] = '01013'
        self.assertIn('VISIBLE_BUS_STOP_ARS_MISMATCH', verifier.compare(worker, public, display)['exclusionReasons'])
        worker['effectiveSnapshot']['lastAcceptedSeoulBusJourney']['routeIdentity'] = 'other'
        with self.assertRaises(ValueError):
            verifier.compare(worker, public, display)

    def test_mixed_snapshot_cannot_choose_a_route_from_two_bus_numbers_or_an_unlinked_arrival(self):
        _, _, display = self.mixed()
        for text in (display['routeEvidenceLabel'].replace('461 하차', '461 506 하차'),
                     display['routeEvidenceLabel'].replace('10:25 도착', '10:26 도착')):
            changed = copy.deepcopy(display)
            changed['routeEvidenceLabel'] = changed['visibleEvidenceLabels'][1] = text
            with self.assertRaises(ValueError):
                verifier.verify_snapshot(changed, '\n'.join(changed['visibleEvidenceLabels']))
        display['rides'][1]['toArs'] = '01012'
        with self.assertRaises(ValueError):
            verifier.verify_snapshot(display, '\n'.join(display['visibleEvidenceLabels']))

    def test_first_bus_with_live_countdown_requires_both_expanded_stop_labels_for_one_route(self):
        worker, _, display = self.mixed(bus_first=True)
        card = display['routeEvidenceLabel'].replace('461 하차 신림동별빛거리입구',
                                                    '도착정보 버스 461 4분 2정류장 여유 버스 461 15분 8정류장 여유')
        display['routeEvidenceLabel'] = display['visibleEvidenceLabels'][1] = card
        board = '간선버스 9분 대림초등학교 승차 01011 파노라마 보기 461 4분2정류장'
        alight = '도보 3분 신림동별빛거리입구 하차 01012 파노라마 보기'
        display['rides'][0].update(fromArs='01011', toArs='01012', fromArsLabel=board, toArsLabel=alight)
        snapshot = self.expanded_mixed_snapshot(display, bus_first=True).replace(
            '- button "2호선사당역 승차 파노라마 보기"',
            f'- button "{board}"\n- button "{alight}"\n- button "2호선사당역 승차 파노라마 보기"')

        def verify(snapshot_text, result=display):
            return verifier.public_mixed_route_request(
                result, snapshot_text, order='bus-rail', departure=verifier.instant(result['requestedDepartureAt']),
                now=verifier.instant(worker['evaluatedAt']))

        self.assertEqual(verify(snapshot)['route']['busToArs'], '01012')
        for invalid in (snapshot.replace(' [expanded]', ''),
                        snapshot.replace(f'- button "{alight}"', alight)):
            with self.assertRaises(ValueError):
                verify(invalid)
        changed = copy.deepcopy(display)
        changed_card = card.replace('버스 461 15분', '버스 506 15분')
        changed['routeEvidenceLabel'] = changed['visibleEvidenceLabels'][1] = changed_card
        with self.assertRaises(ValueError):
            verify(snapshot.replace(card, changed_card), changed)

    def expanded_mixed_snapshot(self, display, bus_first):
        routes = [f'- button "{display["routeEvidenceLabel"]}" [expanded]',
                  '- button "다른 경로 상세보기"']
        boarding, alighting = ('2호선사당역', '신림역') if bus_first else ('4호선노원역', '사당역')
        return '\n'.join([display['visibleEvidenceLabels'][0], *routes, display['visibleEvidenceLabels'][2],
                          f'- button "{boarding} 승차 파노라마 보기"', f'- button "도보 3분 {alighting} 하차 파노라마 보기"'])

    def test_mixed_route_selection_requires_fresh_expanded_rail_alighting_evidence(self):
        for bus_first in (True, False):
            worker, _, display = self.mixed(bus_first)
            display['arrivalClockRounding'] = 'UNKNOWN'
            order = 'bus-rail' if bus_first else 'rail-bus'
            departure = verifier.instant(display['requestedDepartureAt'])
            now = verifier.instant(worker['evaluatedAt'])
            snapshot = self.expanded_mixed_snapshot(display, bus_first)
            request = verifier.public_mixed_route_request(display, snapshot, order=order, departure=departure, now=now)
            self.assertEqual(request['route']['railTo'], '신림' if bus_first else '사당')
            self.assertEqual(request['route']['busNumber'], '461')
            with self.assertRaises(ValueError):
                verifier.public_mixed_route_request(display, snapshot.replace(' [expanded]', ''),
                                                     order=order, departure=departure, now=now)
            with self.assertRaises(ValueError):
                verifier.public_mixed_route_request(display, snapshot.replace('역 하차 파노라마', '역 파노라마'),
                                                     order=order, departure=departure, now=now)
            with self.assertRaises(ValueError):
                verifier.public_mixed_route_request(dict(display, observedAt='2026-10-12T21:09:00+09:00'), snapshot,
                                                     order=order, departure=departure, now=now)

    def test_mixed_route_selection_rejects_worker_reselection_even_with_the_same_bus_name(self):
        worker, _, display = self.mixed()
        departure = verifier.instant(display['requestedDepartureAt'])
        request = verifier.public_mixed_route_request(display, self.expanded_mixed_snapshot(display, False),
            order='rail-bus', departure=departure, now=verifier.instant(worker['evaluatedAt']))
        worker['comparisonRequestedDepartureAt'] = display['requestedDepartureAt']
        seed = {'legs': [{'mode': 'BUS', 'line': {'localRouteId': '100100585'},
                          'from': {'localStopId': '100000111'}, 'to': {'localStopId': '100000222'}}]}
        self.assertTrue(verifier.matches_public_mixed_route(worker, seed, request, order='rail-bus'))
        service = worker['effectiveSnapshot']['lastAcceptedSeoulBusJourney']['rides'][0]['service']
        service['routeId'] = '100100586'
        self.assertFalse(verifier.matches_public_mixed_route(worker, seed, request, order='rail-bus'))
        service['routeId'] = seed['legs'][0]['line']['localRouteId']
        worker['effectiveSnapshot']['effectiveTransitRoute']['departureAt'] = '2026-10-12T21:15:00+09:00'
        self.assertFalse(verifier.matches_public_mixed_route(worker, seed, request, order='rail-bus'))

    def test_different_coordinate_departure_capture_or_line_is_excluded(self):
        cases = []
        changed = copy.deepcopy(self.map)
        changed['requestedCoordinates']['origin']['lat'] += 0.0001
        cases.append((changed, 'REQUEST_COORDINATES_MISMATCH'))
        changed = copy.deepcopy(self.map)
        changed['requestedDepartureAt'] = '2026-10-12T21:15:00+09:00'
        changed['observedAt'] = '2026-10-12T21:14:00+09:00'
        cases.append((changed, 'COMPUTED_DEPARTURE_MISMATCH'))
        changed = copy.deepcopy(self.map)
        changed['observedAt'] = '2026-10-12T21:09:00+09:00'
        cases.append((changed, 'CAPTURE_TIME_SKEW'))
        changed = copy.deepcopy(self.map)
        changed['rides'][0]['line'] = 'LINE_7'
        cases.append((changed, 'VISIBLE_ROUTE_MISMATCH'))
        for changed, reason in cases:
            with self.subTest(reason=reason):
                result = verifier.compare(self.worker, self.public, changed)
                self.assertIn(reason, result['exclusionReasons'])
                self.assertIsNone(result['nominalDisplayGapWithinTwoMinutes'])

    def test_degraded_worker_or_expired_api_cannot_be_compared_as_normal_eta(self):
        for side, key, value in [('worker', 'stale', True), ('worker', 'source', 'TIMETABLE_PROVIDER'),
                                  ('public', 'stale', True), ('public', 'confidence', 'LOW'),
                                  ('worker', 'providersMocked', True)]:
            worker, public = copy.deepcopy(self.worker), copy.deepcopy(self.public)
            (worker if side == 'worker' else public)[key] = value
            with self.subTest(side=side, key=key), self.assertRaises(ValueError):
                verifier.compare(worker, public, self.map)

    def preview(self):
        worker, public = copy.deepcopy(self.worker), copy.deepcopy(self.public)
        reason = 'TRANSIT_TRAIN_NOT_YET_OBSERVED: safe reason'
        worker.update(source='TIMETABLE_PROVIDER', stale=True, failureReason=reason, predictedArrivalAt=None)
        snapshot = worker['effectiveSnapshot']
        snapshot.update(accepted=False, transitTimingBasis='TIMETABLE_ONLY', firstBoardingObservation=None)
        route = snapshot['effectiveTransitRoute']
        for segment in route['segments']:
            if segment['kind'] != 'WALK':
                timing = segment['rideTiming']
                timing.update(basis='TIMETABLE', predictedBoardingAt=timing['timetable']['boardingAt'],
                              predictedArrivalAt=timing['timetable']['arrivalAt'])
        public.update(source=worker['source'], stale=True, failureReason=reason, predictedArrivalAt=None,
                      firstBoardingObservation=None, confidence='LOW',
                      effectiveTransitRoute=None, futureTimetablePrediction=copy.deepcopy(route),
                      _isolationReadWindow={'startedAt': worker['evaluatedAt'], 'finishedAt': worker['evaluatedAt']})
        return worker, public

    def test_explicit_future_preview_comparison_never_counts_as_normal_realtime(self):
        worker, public = self.preview()
        result = verifier.compare_timetable_preview(worker, public, self.map)
        self.assertEqual(result['result'], 'TIMETABLE_DISPLAY_COMPARED')
        self.assertFalse(result['acceptedRealtimeEtaVerified'])
        self.assertTrue(result['futureTimetableDisplayOnly'])
        self.assertFalse(result['actualTripAccuracyVerified'])
        with self.assertRaises(ValueError):
            verifier.compare(worker, public, self.map)

    def test_compares_the_witnessed_saved_timetable_instead_of_the_earlier_diagnostic(self):
        worker, public = self.preview()
        snapshot = worker['effectiveSnapshot']
        saved_plan = copy.deepcopy(snapshot['effectiveTransitRoute'])
        snapshot['lastTimetablePlannedRoute'] = saved_plan
        snapshot['effectiveTransitRoute']['departureAt'] = '2026-10-12T12:15:30Z'
        worker['plannedRefreshReplay'] = {
            'boardingBufferSeconds': 60, 'transferConfidenceMarginSeconds': 60, 'transferBufferSeconds': 0}
        worker['futureTimetablePlanTrace'] = {
            'classification': 'PASSIVE_REAL_FUTURE_TIMETABLE_PLAN_TRACE',
            'additionalHttpCalls': 0, 'responseModified': False,
            'events': [{
                'source': worker['source'], 'stale': True, 'failureReason': worker['failureReason'],
                'evaluatedAt': worker['evaluatedAt'], 'returnedAt': worker['evaluatedAt'],
                'plannedDepartureAt': saved_plan['departureAt'], 'targetArrivalAt': worker['targetArrivalAt'],
                'futureTimetablePlanEvidence': {
                    'route': copy.deepcopy(saved_plan), 'provenance': 'SELECTED_ROUTE_PRESERVED',
                    'fetchedAt': worker['evaluatedAt'], 'failureReason': worker['failureReason']},
            }],
        }
        result = verifier.compare_timetable_preview(worker, public, self.map)
        self.assertEqual(result['result'], 'TIMETABLE_DISPLAY_COMPARED')
        self.assertEqual(result['appComputedDepartureAt'], saved_plan['departureAt'])
        worker['futureTimetablePlanTrace']['events'].clear()
        with self.assertRaises(ValueError):
            verifier.compare_timetable_preview(worker, public, self.map)

    def test_future_preview_rejects_expiry_stale_errors_and_changed_api_prediction(self):
        worker, public = self.preview()
        for mutation in ('expired', 'api_error', 'changed_route', 'different_evaluation', 'normal', 'mixed_ride'):
            w, p = copy.deepcopy(worker), copy.deepcopy(public)
            if mutation == 'expired':
                p['_isolationReadWindow']['finishedAt'] = w['effectiveSnapshot']['effectiveTransitRoute']['departureAt']
            elif mutation == 'api_error': w['failureReason'] = p['failureReason'] = 'TRANSIT_ARRIVAL_API_ERROR: safe'
            elif mutation == 'changed_route': p['futureTimetablePrediction']['arrivalAt'] = '2026-10-12T23:00:00Z'
            elif mutation == 'different_evaluation': p['evaluatedAt'] = '2026-10-12T12:15:02Z'
            elif mutation == 'normal': w['source'] = 'LIVE_PROVIDER'
            else: w['effectiveSnapshot']['effectiveTransitRoute']['segments'][1]['rideTiming']['basis'] = 'FIRST_BOARDING_REALTIME_ADJUSTED_TIMETABLE'
            with self.subTest(mutation=mutation), self.assertRaises(ValueError):
                verifier.compare_timetable_preview(w, p, self.map)

    def test_unknown_rounding_cannot_be_replaced_by_an_invented_exact_clock(self):
        self.map['arrivalClockRounding'] = 'EXACT'
        with self.assertRaises(ValueError):
            verifier.compare(self.worker, self.public, self.map)

    def test_snapshot_labels_and_structured_clocks_must_agree(self):
        snapshot = '\n'.join(self.map['visibleEvidenceLabels'])
        verifier.verify_snapshot(self.map, snapshot)
        for key, value in [('displayedArrivalAt', '2026-10-12T22:26:00+09:00'),
                           ('requestedDepartureAt', '2026-10-12T21:17:00+09:00')]:
            changed = copy.deepcopy(self.map)
            changed[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                verifier.verify_snapshot(changed, snapshot)
        with self.assertRaises(ValueError):
            verifier.verify_snapshot(self.map, 'unrelated map screenshot')

    def test_explicit_departure_date_stays_valid_after_local_midnight(self):
        self.map['requestedDepartureAt'] = '2026-10-12T00:10:00+09:00'
        self.map['visibleEvidenceLabels'][0] = '10월 12일 오전 00:10 출발'
        for observed in ('2026-10-11T23:59:59+09:00', '2026-10-12T00:00:01+09:00'):
            self.map['observedAt'] = observed
            snapshot = '\n'.join(self.map['visibleEvidenceLabels'])
            with self.subTest(observed=observed):
                verifier.verify_snapshot(self.map, snapshot)
        self.map['visibleEvidenceLabels'][0] = '10월 13일 오전 00:10 출발'
        with self.assertRaises(ValueError):
            verifier.verify_snapshot(self.map, '\n'.join(self.map['visibleEvidenceLabels']))
        self.map['visibleEvidenceLabels'][0] = '오늘 오전 00:10 출발'
        self.map['observedAt'] = '2026-10-11T23:59:59+09:00'
        with self.assertRaises(ValueError):
            verifier.verify_snapshot(self.map, '\n'.join(self.map['visibleEvidenceLabels']))


if __name__ == '__main__':
    unittest.main()
