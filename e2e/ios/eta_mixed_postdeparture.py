"""Evaluate mixed-route station forecasts within the existing three Worker rounds."""
import datetime as dt
import re

from eta_planned_route_evidence import _ride_times, _time
from eta_observed_service import observed_service


def _legs(route, order):
    expected = ['BUS', 'SUBWAY'] if order == 'bus-rail' else ['SUBWAY', 'BUS']
    legs = route['segments']
    if (order not in ('bus-rail', 'rail-bus') or route['provider'] != 'odsay' or
            [leg['kind'] for leg in legs] != ['WALK', expected[0], 'WALK', expected[1], 'WALK'] or
            [leg['sequence'] for leg in legs] != list(range(5))):
        raise ValueError('Unsupported mixed route')
    return legs


def mixed_observation_window(route, worker, *, evaluation_index, now):
    """Look at inbound alighting first and the current final vehicle on the last round."""
    if evaluation_index not in (1, 2) or not worker.get('nextCheckAt'):
        return None
    try:
        legs = _legs(route, worker['mixedRouteOrder'])
        for index in (1, 3) if evaluation_index == 1 else (3,):
            ride = legs[index]
            board, alight = _ride_times(ride)
            at = max(now + dt.timedelta(seconds=2), _time(worker['nextCheckAt']),
                     _time(route['departureAt']) + dt.timedelta(seconds=10), board + dt.timedelta(seconds=1),
                     alight - dt.timedelta(minutes=4 if index == 3 else 5))
            if ride.get('toName') and at < min(alight, _time(worker['targetArrivalAt'])):
                return {'stage': 'MIXED_FINAL_ALIGHTING' if index == 3 else 'MIXED_INBOUND_ALIGHTING',
                        'at': at.isoformat(), 'sequence': index, 'mode': ride['kind'], 'station': ride['toName']}
    except (KeyError, TypeError, ValueError):
        return None
    return None


def deferred_rail_bus_plan(worker):
    """A matched rail prefix and explicit bus stops are evidence of a pending transfer only."""
    try:
        snapshot = worker['effectiveSnapshot']
        pending = snapshot['deferredSeoulBusTransfer']
        rail, bus, stops = (pending[key] for key in ('railPlan', 'bus', 'stops'))
        segments = rail['segments'] + pending['transferWalk'] + [bus] + pending['egressWalk']
        _legs({**rail, 'segments': segments}, worker['mixedRouteOrder'])
        _, alight = _ride_times(segments[1])
        if (worker['mixedRouteOrder'] != 'rail-bus' or snapshot['accepted'] is not False or
                snapshot.get('inProgressPlannedRoute') is not None or bus.get('busRidePrediction') is not None or
                worker.get('predictedArrivalAt') is not None or alight != _time(rail['arrivalAt']) or
                not _time(worker['recommendedDepartureAt']) <= _time(rail['departureAt']) < alight <
                _time(pending['trackingUntil']) <= _time(worker['targetArrivalAt']) or
                not all(re.fullmatch(r'[1-9][0-9]{8}', stops[k]) for k in ('routeId', 'from', 'to')) or
                not all(re.fullmatch(r'[0-9]{5}', stops[k]) and stops[k] != '00000' for k in ('fromArs', 'toArs')) or
                stops['from'] == stops['to']):
            return None
        return pending
    except (KeyError, TypeError, ValueError):
        return None


def deferred_rail_bus_window(pending, worker, *, evaluation_index, now):
    if evaluation_index not in (1, 2):
        return None
    rail = (pending.get('railUpdate') or {}).get('route') or pending['railPlan']
    arrival = _time(rail['arrivalAt'])
    # A delayed train can reach the stop after its timetable. Keep the last
    # existing evaluation for a late forecast or a direct alighting report.
    station_window = arrival + dt.timedelta(seconds=-300 if evaluation_index == 1 else 30)
    at = max(now + dt.timedelta(seconds=2), _time(worker['nextCheckAt']),
             _time(rail['departureAt']) + dt.timedelta(minutes=1),
             station_window)
    limit = arrival if evaluation_index == 1 else arrival + dt.timedelta(minutes=2)
    if at >= min(_time(pending['trackingUntil']), limit):
        return None
    return {'stage': 'DEFERRED_BUS_CONNECTION', 'mode': 'SUBWAY', 'sequence': 1,
            'station': rail['segments'][-1]['toName'], 'at': at.isoformat()}


def _bus_binding(journey, route, sequence):
    ride, = journey['rides']
    if ride['sequence'] != sequence or (journey['routeIdentity'], journey['departureAt']) != (
            route['identity'], route['departureAt']):
        raise ValueError('Unbound bus')
    service = ride['service']
    endpoints = [service[point] for point in ('boarding', 'alighting')]
    if (not re.fullmatch(r'[1-9][0-9]{8}', service['routeId']) or not service['direction'] or
            not re.fullmatch(r'[a-f0-9]{64}', service['vehicleKey']) or
            any(not re.fullmatch(r'[1-9][0-9]{8}', stop['stationId']) or
                not re.fullmatch(r'[0-9]{5}', stop['arsId']) or stop['arsId'] == '00000' or
                type(stop['order']) is not int for stop in endpoints) or
            not 1 <= endpoints[0]['order'] < endpoints[1]['order'] <= 999 or
            endpoints[0]['stationId'] == endpoints[1]['stationId']):
        raise ValueError('Invalid bus service')
    return service


def _walk_duration(leg):
    seconds = leg.get('durationSeconds')
    if seconds is None:
        minutes = leg['durationMinutes']
        if type(minutes) is not int or minutes < 0:
            raise ValueError('Invalid provider walk duration')
        seconds = minutes * 60
    if type(seconds) is not int or seconds < 0:
        raise ValueError('Invalid provider walk duration')
    return dt.timedelta(seconds=seconds)


def _reported_rail_alighting(update, route, leg, prior_timing, now):
    report, = (row for row in update['reportedAlightings'] if row['segmentSequence'] == leg['sequence'])
    reported, checked, received = (_time(report[key]) for key in ('sourceUpdatedAt', 'checkedAt', 'recordedAt'))
    timing = leg['rideTiming']
    table = timing['timetable']
    reported_service = observed_service({**leg, 'rideTiming': {**timing, 'observedService': report['service']}})
    service = timing.get('observedService')
    same_train = (reported_service == service if service else
                  reported_service['trainNumber'] in {table['trainNumber'], table.get('realtimeTrainNumber')})
    if (not same_train or service != prior_timing.get('observedService') or table != prior_timing['timetable'] or
            timing['predictedBoardingAt'] != prior_timing['predictedBoardingAt'] or
            report['routeIdentity'] != route['identity'] or _time(report['routeDepartureAt']) != _time(route['departureAt']) or
            timing['basis'] != 'PLANNED_RIDE_BASELINE' or timing.get('observationSourceUpdatedAt') is not None or
            _time(timing['reportedAlightingAt']) != reported or _time(timing['predictedArrivalAt']) != reported or
            not _time(timing['predictedBoardingAt']) < reported <= checked <= now or
            not reported <= received <= min(checked + dt.timedelta(seconds=5), reported + dt.timedelta(seconds=120)) or
            (checked - reported).total_seconds() > 120 or (now - reported).total_seconds() > 1200 or
            received > now and checked != now):
        raise ValueError('Unbound planned subway alighting report')
    return reported


def qualifying_mixed_observation(worker):
    """Require a bound vehicle, a usable transfer and a fresh upstream or final forecast."""
    try:
        order = worker['mixedRouteOrder']
        snapshot, prediction = worker['effectiveSnapshot'], worker['mixedPredictionAtEvaluation']
        original, update = snapshot['inProgressPlannedRoute'], snapshot['plannedRouteUpdate']
        route = update['route']
        public_route = prediction['effectiveTransitRoute']
        before = worker['mixedPlanBeforeEvaluation']
        deferred = before.get('deferredTransfer') if not before.get('route') else None
        prior = original if deferred else before['route']
        identity, departure = original['identity'], _time(original['departureAt'])
        now, source = _time(worker['evaluatedAt']), _time(update['sourceUpdatedAt'])
        basis = prediction['basis']
        max_age = {'FINAL_BUS_ALIGHTING_REPORTED': 1200, 'FINAL_TRAIN_ALIGHTING_REPORTED': 1200,
                   'MATCHED_TRAIN_REALTIME': 120}.get(basis, 45)
        if (update.get('failure') or update['routeIdentity'] != identity or prediction['routeIdentity'] != identity or
                _time(prediction['sourceUpdatedAt']) != source or _time(prediction['presentedAt']) != now or
                not 0 <= (now - source).total_seconds() <= max_age or now < departure or
                any(r['identity'] != identity or _time(r['departureAt']) != departure for r in (route, prior, public_route))):
            return None
        legs, original_legs, prior_legs, public_legs = (_legs(r, order) for r in (route, original, prior, public_route))
        for index in (0, 2, 4):
            if legs[index] != original_legs[index] or public_legs[index] != legs[index]:
                return None
        for index in (1, 3):
            if any(legs[index].get(key) != original_legs[index].get(key) or
                   legs[index].get(key) != public_legs[index].get(key) for key in ('lineName', 'fromName', 'toName')) or \
                    _ride_times(legs[index]) != _ride_times(public_legs[index]):
                return None
        access, walk, egress = (_walk_duration(legs[i]) for i in (0, 2, 4))
        first_board, first_alight = _ride_times(legs[1])
        final_board, final_alight = _ride_times(legs[3])
        transfer = legs[3]['transferTiming']
        arrival = _time(prediction['predictedArrivalAt'])
        if (not departure + access <= first_board < first_alight or
                transfer['walkingSeconds'] != walk.total_seconds() or _time(transfer['previousArrivalAt']) != first_alight or
                _time(transfer['physicalReadyAt']) != first_alight + walk or
                transfer['requiredMarginSeconds'] != max(transfer['bufferSeconds'], transfer['confidenceMarginSeconds']) or
                transfer['requiredMarginSeconds'] < 0 or _time(transfer['confidenceReadyAt']) != first_alight + walk +
                dt.timedelta(seconds=transfer['requiredMarginSeconds']) or
                not _time(transfer['confidenceReadyAt']) <= _time(transfer['boardingAt']) == final_board < final_alight or
                arrival != final_alight + egress or any(arrival != _time(r['arrivalAt']) for r in (route, public_route)) or
                now >= arrival):
            return None
        bus_index = 1 if order == 'bus-rail' else 3
        bus = legs[bus_index]['busRidePrediction']
        prior_bus = prior_legs[bus_index]['busRidePrediction']
        service = _bus_binding(snapshot['plannedSeoulBusJourney'], route, bus_index)
        if deferred:
            rail, stops = deferred['railPlan'], deferred['stops']
            prior_rail = rail['segments'][1]
            if (basis != 'MATCHED_TRAIN_AND_BUS_REALTIME' or bus_index != 3 or
                    update.get('railToBusConnectionObserved') is not True or
                    (rail['identity'], _time(rail['departureAt'])) != (identity, departure) or
                    legs[0] != rail['segments'][0] or [legs[2]] != deferred['transferWalk'] or
                    [legs[4]] != deferred['egressWalk'] or
                    any(legs[1].get(key) != prior_rail.get(key) for key in ('lineName', 'fromName', 'toName')) or
                    any(legs[3].get(key) != deferred['bus'].get(key) for key in ('lineName', 'fromName', 'toName')) or
                    (service['routeId'], service['boarding']['stationId'], service['alighting']['stationId'],
                     service['boarding']['arsId'], service['alighting']['arsId']) !=
                    tuple(stops[key] for key in ('routeId', 'from', 'to', 'fromArs', 'toArs'))):
                return None
            old_service = service
        else:
            old_service = _bus_binding(before['busJourney'], prior, bus_index)
        if any(service[field] != old_service[field] for field in ('routeId', 'direction', 'boarding', 'alighting')):
            return None
        train_index = 4 - bus_index
        train = legs[train_index]['rideTiming']
        prior_train = (prior_rail if deferred else prior_legs[train_index])['rideTiming']
        fields = ('provider', 'serviceDate', 'line', 'directionCode', 'serviceClass', 'fromStationCode', 'toStationCode')
        if any(not train['timetable'][field] or train['timetable'][field] != prior_train['timetable'][field] for field in fields):
            return None
        evidence_kind = 'FORECAST'
        if basis == 'FINAL_BUS_ALIGHTING_REPORTED' and bus_index == 3:
            report = update['reportedBusAlighting']
            checked, reported = _time(report['checkedAt']), _time(report['reportedAt'])
            if (service != old_service or report['service'] != service or report['routeIdentity'] != identity or
                    report['sequence'] != bus_index or _time(report['departureAt']) != departure or
                    bus['boardingAt'] != prior_bus['boardingAt'] or
                    prior_bus.get('reportedAlightingAt') is not None or _time(bus['reportedAlightingAt']) != reported or
                    reported != source or final_alight != reported or not final_board < reported <= checked <= now or
                    (checked - reported).total_seconds() > 45 or bus.get('alightingObservationSourceUpdatedAt') is not None):
                return None
            stage, evidence_kind = 'FINAL_ALIGHTING', 'STOP_REPORTED'
        elif basis == 'FINAL_TRAIN_ALIGHTING_REPORTED' and train_index == 3:
            reported = _reported_rail_alighting(update, route, legs[train_index], prior_train, now)
            if (service != old_service or prior_train.get('reportedAlightingAt') is not None or
                    _time(public_legs[train_index]['rideTiming']['reportedAlightingAt']) != reported or reported != source):
                return None
            stage, evidence_kind = 'FINAL_ALIGHTING', 'STOP_REPORTED'
        elif basis == 'MATCHED_BUS_REALTIME' and service == old_service:
            old_source = prior_bus.get('alightingObservationSourceUpdatedAt') or prior_bus['sourceUpdatedAt']
            board, alight = _ride_times(legs[bus_index])
            forecast_source = _time(bus['alightingObservationSourceUpdatedAt'])
            if (bus['boardingAt'] != prior_bus['boardingAt'] or not _time(old_source) < forecast_source or
                    not board <= source <= forecast_source <= now < alight):
                return None
            stage = 'INBOUND_CONNECTION' if bus_index == 1 else 'FINAL_ALIGHTING'
        elif basis == 'MATCHED_TRAIN_AND_BUS_REALTIME' and bus_index == 3 and update.get('railToBusConnectionObserved') is True:
            bus_source = _time(bus['sourceUpdatedAt'])
            if train.get('reportedAlightingAt') is not None:
                reported = _reported_rail_alighting(update, route, legs[1], prior_train, now)
                if (_time(public_legs[1]['rideTiming']['reportedAlightingAt']) != reported or
                        source != bus_source or not bus_source <= now < final_board):
                    return None
                evidence_kind = 'STOP_REPORTED'
            else:
                if train['basis'] not in ('PLANNED_RIDE_ALIGHTING_REALTIME', 'FIRST_RIDE_BOARDING_AND_ALIGHTING_REALTIME',
                                          'OBSERVED_SUBWAY_SERVICE_REALTIME', 'REPORTED_BOARDING_AND_ALIGHTING_REALTIME'):
                    return None
                sources = [_time(train['observationSourceUpdatedAt']), bus_source]
                if train.get('boardingObservationSourceUpdatedAt') and not train.get('reportedBoarding'):
                    sources.append(_time(train['boardingObservationSourceUpdatedAt']))
                if source != min(sources) or max(sources) > now or not first_board < now < first_alight:
                    return None
            stage = 'INBOUND_CONNECTION'
        elif basis == 'MATCHED_TRAIN_REALTIME' and bus_index == 1 and update.get('onlyLastRideObserved') is True:
            old_source = prior_train.get('observationSourceUpdatedAt')
            if (service != old_service or train['timetable'] != prior_train['timetable'] or
                    train.get('observedService') != prior_train.get('observedService') or
                    train['predictedBoardingAt'] != prior_train['predictedBoardingAt'] or
                    train['basis'] != 'PLANNED_RIDE_ALIGHTING_REALTIME' or
                    _time(train['observationSourceUpdatedAt']) != source or not final_board < now < final_alight or
                    (old_source and _time(old_source) >= source)):
                return None
            stage = 'FINAL_ALIGHTING'
        else:
            return None
        return {**prediction, 'mixedStage': stage, 'maxAgeSeconds': max_age, 'alightingEvidence': evidence_kind}
    except (KeyError, TypeError, ValueError):
        return None


def mixed_postdeparture_audit(evaluations):
    checked = [row for row in evaluations[1:] if row.get('uiResult') == 'PROVISIONAL_PASSED' and row.get('originSearchCalls') == 0]
    stages = {row.get('mixedStage') for row in checked}
    departure = evaluations[0].get('recommendedDepartureAt') if evaluations else None
    unchanged = bool(departure and checked and all(row.get('recommendedDepartureAt') == departure for row in evaluations))
    no_new_alarm = bool(evaluations) and all(row.get('automaticAlarmStateCount') == 0 for row in evaluations)
    first = evaluations[0] if evaluations else {}
    initial_proven = (first.get('accepted') is True or
                      first.get('deferredRailBusTransfer') == 'PENDING_WITH_BOUND_STOPS' and
                      any(row.get('deferredRailBusTransfer') == 'CONNECTED' for row in checked))
    return {'classification': 'REAL_MIXED_POSTDEPARTURE_FORECAST_NOT_PHYSICAL_TRIP',
            'result': 'PASSED' if len(evaluations) == 3 and initial_proven and unchanged and
                     no_new_alarm and {'INBOUND_CONNECTION', 'FINAL_ALIGHTING'} <= stages else 'PARTIAL',
            'evaluationCount': len(evaluations), 'departureRecommendationUnchanged': unchanged,
            'inboundConnectionApiAndAppVerified': 'INBOUND_CONNECTION' in stages,
            'finalAlightingApiAndAppVerified': 'FINAL_ALIGHTING' in stages, 'physicalArrivalMeasured': False}
