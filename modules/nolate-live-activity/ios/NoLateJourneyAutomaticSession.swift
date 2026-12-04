import CryptoKit
import Foundation

/// Opt-in development state only. Execution is bound to the platform by the native runtime.
/// Raw coordinates live only in the local envelope; Departure is the entire upload allow-list.
struct NoLateJourneyAutomaticSession: Sendable {
  typealias Core = NoLateJourneyEngineCore

  struct Binding: Codable, Equatable, Sendable {
    let sessionId: String
    let scheduleId: String
    let generation: Int64
    let routeRevision: Int64
    let clientOwnerId: String
    let routeInputDigest: String
    let preparedAtEpochSeconds: TimeInterval
    let expiresAtEpochSeconds: TimeInterval
    let execution: String
    let syncScope: String
    let savedRouteValidated: Bool?
    let guidanceEnabled: Bool?
    var rerouteValidated: Bool? = nil
    let apiOrigin: String?
    let authMemberId: Int64?
    let loginGeneration: Int64?
    var officialBusAdmission: NoLateJourneyRouteNormalizer.OfficialBusAdmission? = nil
    var officialSubwayAdmission: NoLateJourneyRouteNormalizer.OfficialSubwayAdmission? = nil
    var officialBusAdmissions: [NoLateJourneyRouteNormalizer.OfficialBusAdmission]? = nil
    var officialSubwayAdmissions: [NoLateJourneyRouteNormalizer.OfficialSubwayAdmission]? = nil

    func busProof(at index: Int) -> NoLateJourneyRouteNormalizer.OfficialBusAdmission? {
      if officialBusAdmission?.busLegIndex == index { return officialBusAdmission }
      return officialBusAdmissions?.first { $0.busLegIndex == index }
    }

    func subwayProof(at index: Int) -> NoLateJourneyRouteNormalizer.OfficialSubwayAdmission? {
      if officialSubwayAdmission?.subwayLegIndex == index { return officialSubwayAdmission }
      return officialSubwayAdmissions?.first { $0.subwayLegIndex == index }
    }

  }

  struct Departure: Codable, Equatable, Sendable {
    let schemaVersion: Int
    let sessionId: String
    let scheduleId: String
    let generation: Int64
    let routeRevision: Int64
    let clientOwnerId: String
    let routeInputDigest: String
    let eventKey: String
    let sequence: Int
    let type: String
    let occurredAtEpochSeconds: TimeInterval
    let execution: String
  }

  struct Envelope: Codable, Equatable, Sendable {
    let schemaVersion: Int
    let routeJSON: String
    let binding: Binding
    let engine: Core.Snapshot
    let departure: Departure?
    let departureAcknowledged: Bool
    let bus: NoLateJourneyBusApproachCore.Snapshot?
    var completedLegSequence: Int64? = nil
    var subwayLegIndex: Int? = nil
  }

  enum Failure: Error, Equatable {
    case invalidBinding, invalidRoute, invalidEnvelope, expired, acknowledgementMismatch
  }

  let routeJSON: String
  let routeContext: String
  let routeLegs: [NoLateGuidanceRouteLeg]
  let indoorTransferIndices: Set<Int>
  let binding: Binding
  private(set) var core: Core
  private(set) var departure: Departure?
  private(set) var departureAcknowledged = false
  private(set) var bus: NoLateJourneyBusApproachCore?
  // Live vehicle identity/history is deliberately NOT part of Envelope. A restored session
  // needs a new verified route binding and fresh independent observations before boarding.
  private(set) var ride: NoLateJourneyBusRideCore?
  // Subway references and passenger correlation are native-only and never restored as fact.
  private(set) var subway: NoLateJourneySubwayRideCore?
  private var stationDeparture: NoLateStationDepartureTrace?
  private(set) var subwaySeparation: NoLateJourneySubwaySeparationCore?
  // Persist only the active occurrence after a verified platform handoff. Train
  // identity, boarding confirmation and passenger fixes must be acquired again.
  private var subwayLegCursor: Int?
  var requestedSubwayLegIndex: Int? { requestedSubwayLegIndex(now: core.snapshot.lastEvaluationAt) }
  func requestedSubwayLegIndex(now: Double) -> Int? {
    guard !core.snapshot.status.isTerminal, now.isFinite, now >= core.snapshot.lastEvaluationAt,
      now < binding.expiresAtEpochSeconds, finalWalk?.committed != true else { return nil }
    if let transfer = transferWalk, transfer.committed {
      guard transfer.readyForNextTransit, transfer.route.nextTransitKind == "SUBWAY",
        let until = transfer.snapshot.validUntil, now < until else { return nil }
      return transfer.route.nextTransitLegIndex
    }
    guard bus == nil else { return nil }
    let index = subwayLegCursor ?? 1
    return routeLegs.indices.contains(index) && routeLegs[index].kind == "SUBWAY" ? index : nil
  }
  private(set) var alightingRoute: NoLateJourneyBusAlightingPolicy.Route?
  private(set) var separation: NoLateJourneyBusSeparationCore?
  // Final-walk handoff/motion is also memory-only. Cold restore needs new ride evidence.
  private(set) var finalWalk: NoLateJourneyFinalWalkCore?
  private var measuredDestinationWalk: NoLateJourneyFinalWalkCore?
  // A transfer reaches the next boarding point, never the journey destination.
  // Like the ride and final walk, its evidence deliberately does not survive restore.
  private(set) var transferWalk: NoLateJourneyTransferWalkCore?
  private(set) var completedLegSequence: Int64 = 0
  var walkingHandoffCommitted: Bool { finalWalk?.committed == true || transferWalk?.committed == true }
  /// No cursor is accepted from JS. Next occurrence is derived from this session's
  /// fresh walking handoff; a static route index is never a boarding confirmation.
  func requestedBusLegIndex(now:Double) -> Int? {
    guard !core.snapshot.status.isTerminal, now.isFinite, now >= core.snapshot.lastEvaluationAt,
      now < binding.expiresAtEpochSeconds, finalWalk?.committed != true else { return nil }
    if let transfer = transferWalk, transfer.committed {
      guard transfer.readyForNextTransit, transfer.route.nextTransitKind == "BUS",
        let until = transfer.snapshot.validUntil, now < until else { return nil }
      return transfer.route.nextTransitLegIndex
    }
    return bus?.snapshot.route.legIndex
  }
  func approachForAdmission(now:Double) -> NoLateJourneyBusApproachCore.Route? {
    guard let index = requestedBusLegIndex(now:now) else { return nil }
    if index == bus?.snapshot.route.legIndex { return bus?.snapshot.route }
    return NoLateJourneyRouteNormalizer.prepareBusApproachForLeg(json:routeJSON,legIndex:index,
      allowSynthetic:binding.syncScope == "SANDBOX", busAdmissions:binding.officialBusAdmissions ?? [],
      subwayAdmissions:binding.officialSubwayAdmissions ?? [])
  }
  let busUnavailableReason: String?
  var envelope: Envelope {
    Envelope(schemaVersion: 1, routeJSON: routeJSON, binding: binding, engine: core.snapshot,
             departure: departure, departureAcknowledged: departureAcknowledged, bus: bus?.snapshot,
             completedLegSequence:completedLegSequence == 0 ? nil : completedLegSequence, subwayLegIndex:subwayLegCursor)
  }
  var pendingDeparture: Departure? { core.snapshot.status.isTerminal || departureAcknowledged ? nil : departure }
  var inputSource: Core.InputSource { core.snapshot.route.provenance == .syntheticReplay ? .replay : .realLocation }

  init(routeJSON: String, bindingJSON: String, now: TimeInterval,
    rideRoute: NoLateJourneyBusRideCore.Route? = nil) throws {
    let binding = try Self.decodeBinding(bindingJSON, now: now)
    guard now < binding.expiresAtEpochSeconds else { throw Failure.expired }
    let prepared = try Self.prepare(routeJSON, binding: binding, now: now)
    self.routeJSON = routeJSON
    routeContext = prepared.context
    routeLegs = prepared.guidanceLegs
    indoorTransferIndices = prepared.indoorTransferIndices
    self.binding = binding
    core = try Core(identity: Self.identity(binding), route: prepared.route,
                    armedAt: now, expiresAt: binding.expiresAtEpochSeconds)
    stationDeparture = NoLateStationDepartureTrace(json: routeJSON, binding: binding, engine: core)
    measuredDestinationWalk = NoLateJourneyFinalWalkCore.measuredDestination(json: routeJSON,
      binding: binding, identity: core.snapshot.identity, finalTransitIndex: routeLegs.count - 2)
    busUnavailableReason = prepared.busUnavailableReason
    bus = try prepared.busRoute.map { try NoLateJourneyBusApproachCore(identity: Self.identity(binding), route: $0,
      armedAt: now, expiresAt: binding.expiresAtEpochSeconds) }
    ride = try Self.prepareRide(rideRoute, binding: binding, approach: prepared.busRoute, armedAt: now)
    alightingRoute = Self.prepareAlighting(rideRoute, binding: binding, json: routeJSON)
    separation = alightingRoute == nil ? nil : rideRoute.map { NoLateJourneyBusSeparationCore(route:$0) }
    finalWalk = alightingRoute == nil ? nil : rideRoute.flatMap {
      NoLateJourneyFinalWalkCore.prepare(json:routeJSON,ride:$0,officialBusAdmission:binding.busProof(at:$0.approach.legIndex))
    }.map { NoLateJourneyFinalWalkCore(route:$0) }
    transferWalk = alightingRoute == nil ? nil : rideRoute.flatMap {
      NoLateJourneyTransferWalkCore.prepare(json:routeJSON,ride:$0,officialBusAdmission:binding.busProof(at:$0.approach.legIndex),
        busAdmissions:binding.officialBusAdmissions ?? [],subwayAdmissions:binding.officialSubwayAdmissions ?? [])
    }.map { NoLateJourneyTransferWalkCore(route:$0) }
  }

  /// The replacement is active immediately, with fresh location and transit evidence.
  /// The old departure receipt is not sent again.
  init(replacing previous: NoLateJourneyAutomaticSession, routeJSON: String, bindingJSON: String,
       now: TimeInterval) throws {
    try self.init(routeJSON: routeJSON, bindingJSON: bindingJSON, now: now)
    guard previous.core.snapshot.status == .active, previous.departureAcknowledged,
      previous.pendingDeparture == nil, binding.rerouteValidated == true,
      binding.officialBusAdmission != nil, binding.sessionId != previous.binding.sessionId,
      binding.scheduleId == previous.binding.scheduleId,
      previous.binding.generation < 9_007_199_254_740_991,
      binding.generation == previous.binding.generation + 1,
      previous.binding.routeRevision < 9_007_199_254_740_991,
      binding.routeRevision == previous.binding.routeRevision + 1,
      binding.clientOwnerId == previous.binding.clientOwnerId,
      binding.execution == previous.binding.execution,
      binding.syncScope == previous.binding.syncScope,
      binding.authMemberId == previous.binding.authMemberId,
      binding.loginGeneration == previous.binding.loginGeneration,
      binding.expiresAtEpochSeconds <= previous.binding.expiresAtEpochSeconds else {
      throw Failure.invalidBinding
    }
    core = try Core(replacing: previous.core, identity: Self.identity(binding), route: core.snapshot.route,
      at: now, expiresAt: binding.expiresAtEpochSeconds)
    departure = Self.makeDeparture(binding, occurredAt: now)
    departureAcknowledged = true
  }

  init(restoring envelope: Envelope, routeJSON: String, bindingJSON: String, now: TimeInterval,
    rideRoute: NoLateJourneyBusRideCore.Route? = nil) throws {
    let binding = try Self.decodeBinding(bindingJSON, now: now)
    let prepared = try Self.prepare(routeJSON, binding: binding, now: now)
    guard envelope.schemaVersion == 1, envelope.routeJSON == routeJSON, envelope.binding == binding,
          envelope.engine.identity == Self.identity(binding), envelope.engine.route == prepared.route,
          envelope.engine.policy == Core.Policy(), envelope.engine.expiresAt == binding.expiresAtEpochSeconds,
          envelope.engine.armedAt >= binding.preparedAtEpochSeconds - 2,
          envelope.engine.armedAt < binding.expiresAtEpochSeconds else { throw Failure.invalidEnvelope }
    let hasDeparture = envelope.engine.departureEventKey != nil
    guard hasDeparture == (envelope.departure != nil),
          !envelope.departureAcknowledged || envelope.departure != nil else { throw Failure.invalidEnvelope }
    if let departure = envelope.departure {
      guard departure == Self.makeDeparture(binding, occurredAt: departure.occurredAtEpochSeconds),
            departure.occurredAtEpochSeconds.isFinite,
            departure.occurredAtEpochSeconds >= envelope.engine.armedAt - 0.001,
            departure.occurredAtEpochSeconds < binding.expiresAtEpochSeconds + 0.001,
            departure.occurredAtEpochSeconds <= now + 2 else { throw Failure.invalidEnvelope }
    }
    self.routeJSON = routeJSON
    routeContext = prepared.context
    routeLegs = prepared.guidanceLegs
    indoorTransferIndices = prepared.indoorTransferIndices
    self.binding = binding
    core = try Core(restoring: envelope.engine, now: now)
    measuredDestinationWalk = NoLateJourneyFinalWalkCore.measuredDestination(json: routeJSON,
      binding: binding, identity: core.snapshot.identity, finalTransitIndex: routeLegs.count - 2)
    if core.snapshot.status == .armed {
      stationDeparture = NoLateStationDepartureTrace(json: routeJSON, binding: binding, engine: core)
    }
    departure = envelope.departure
    departureAcknowledged = envelope.departureAcknowledged
    guard (0...9_007_199_254_740_991).contains(envelope.completedLegSequence ?? 0) else { throw Failure.invalidEnvelope }
    completedLegSequence = envelope.completedLegSequence ?? 0
    busUnavailableReason = prepared.busUnavailableReason
    let restoredApproach: NoLateJourneyBusApproachCore.Route?
    if let index = envelope.subwayLegIndex {
      guard envelope.bus == nil, (3...29).contains(index), index % 2 == 1,
        routeLegs.indices.contains(index), routeLegs[index].kind == "SUBWAY",
        envelope.engine.status == .active || envelope.engine.status.isTerminal else { throw Failure.invalidEnvelope }
      subwayLegCursor = index
    }
    if let savedBus = envelope.bus {
      let index = savedBus.route.legIndex
      restoredApproach = index == 1 ? prepared.busRoute : NoLateJourneyRouteNormalizer.prepareBusApproachForLeg(json:routeJSON,
        legIndex:index,allowSynthetic:binding.syncScope == "SANDBOX", busAdmissions:binding.officialBusAdmissions ?? [],
      subwayAdmissions:binding.officialSubwayAdmissions ?? [])
      guard index == 1 || envelope.engine.status == .active || envelope.engine.status.isTerminal else { throw Failure.invalidEnvelope }
      guard let route = restoredApproach, savedBus.route == route, savedBus.identity == Self.identity(binding),
            savedBus.policy == NoLateJourneyBusApproachCore.Policy(), savedBus.armedAt == envelope.engine.armedAt,
            savedBus.expiresAt == binding.expiresAtEpochSeconds,
            envelope.engine.status.isTerminal || !savedBus.terminated else { throw Failure.invalidEnvelope }
      bus = try NoLateJourneyBusApproachCore(restoring: savedBus, now: now)
    } else {
      restoredApproach = subwayLegCursor == nil ? prepared.busRoute : nil
      // Pre-P2 envelopes had no bus snapshot. Recover with fresh evidence, never fabricate WAITING.
      bus = try restoredApproach.map {
        let fresh = try NoLateJourneyBusApproachCore(identity: Self.identity(binding), route: $0,
          armedAt: envelope.engine.armedAt, expiresAt: binding.expiresAtEpochSeconds)
        return try NoLateJourneyBusApproachCore(restoring: fresh.snapshot, now: now)
      }
    }
    ride = try Self.prepareRide(rideRoute, binding: binding, approach: restoredApproach, armedAt: envelope.engine.armedAt)
    alightingRoute = Self.prepareAlighting(rideRoute, binding: binding, json: routeJSON)
    separation = alightingRoute == nil ? nil : rideRoute.map { NoLateJourneyBusSeparationCore(route:$0) }
    finalWalk = alightingRoute == nil ? nil : rideRoute.flatMap {
      NoLateJourneyFinalWalkCore.prepare(json:routeJSON,ride:$0,officialBusAdmission:binding.busProof(at:$0.approach.legIndex))
    }.map { NoLateJourneyFinalWalkCore(route:$0) }
    transferWalk = alightingRoute == nil ? nil : rideRoute.flatMap {
      NoLateJourneyTransferWalkCore.prepare(json:routeJSON,ride:$0,officialBusAdmission:binding.busProof(at:$0.approach.legIndex),
        busAdmissions:binding.officialBusAdmissions ?? [],subwayAdmissions:binding.officialSubwayAdmissions ?? [])
    }.map { NoLateJourneyTransferWalkCore(route:$0) }
    if core.snapshot.status.isTerminal { bus?.stop(now: now); ride?.stop(); subway?.stop(); subwaySeparation?.stop(); separation?.stop(); finalWalk?.stop(); transferWalk?.stop() }
  }

  /// True only when a new, valid, fresh location reaches the core's accepted-observation state.
  @discardableResult
  mutating func ingest(coordinate: Core.Coordinate, accuracy: Double, observedAt: TimeInterval, now: TimeInterval,
    vehicles: [NoLateJourneyBusRideCore.Vehicle] = [], subwayInput: NoLateSavedGuidanceSubwayPolicy.Input? = nil) -> Bool {
    guard !core.snapshot.status.isTerminal else { return false }
    let previousObservationAt = core.snapshot.lastObservationAt
    let previous = core.snapshot.lastObservationSequence ?? 0
    guard previous < Int64.max - 1 else { stop(now:now); return false }
    let events = core.ingest(.init(identity: core.snapshot.identity, sequence: previous + 1,
      observedAt: observedAt, coordinate: coordinate, horizontalAccuracyMeters: accuracy, source: inputSource), now: now)
    if let detected = events.first(where: { $0.type == .departed }), departure == nil {
      departure = Self.makeDeparture(binding, occurredAt: detected.observedAt)
    }
    var busAccepted = false
    if core.snapshot.status == .active || (core.snapshot.status == .armed && core.snapshot.route.waitsForSubwayBoarding == true) {
      // Once departed, the old walking projection must not reject valid movement along the bus path.
      let observation = Core.Observation(identity: core.snapshot.identity, sequence: previous + 1,
        observedAt: observedAt, coordinate: coordinate, horizontalAccuracyMeters: accuracy, source: inputSource)
      if let input = subwayInput, now < input.validUntil,
        input.route.identity == core.snapshot.identity, input.route.legIndex == requestedSubwayLegIndex(now:now) {
        if subway?.route != input.route,
          subway == nil || subway?.route.legIndex != input.route.legIndex,
          let next = try? NoLateJourneySubwayRideCore(route:input.route,
            armedAt:core.snapshot.armedAt,expiresAt:binding.expiresAtEpochSeconds,
            track: NoLateJourneyRouteNormalizer.subwayTrack(json:routeJSON,proof:binding.subwayProof(at:input.route.legIndex),route:input.route)) {
          if transferWalk?.readyForNextTransit == true {
            retireTransitLeg(now:now)
            subwayLegCursor = input.route.legIndex
          }
          subway = next
          if let walk = NoLateJourneyFinalWalkCore.prepare(json:routeJSON,subway:input.route,
            busAdmissions:binding.officialBusAdmissions ?? [],subwayAdmissions:binding.officialSubwayAdmissions ?? [binding.officialSubwayAdmission].compactMap { $0 }) {
            if walk.isTransfer {
              let nextIndex = walk.walkingLegIndex + 1
              transferWalk = NoLateJourneyTransferWalkCore(route:.init(walkingLegIndex:walk.walkingLegIndex,
                nextTransitLegIndex:nextIndex,nextTransitKind:routeLegs[nextIndex].kind,walk:walk))
            } else {
              finalWalk = NoLateJourneyFinalWalkCore(route:walk)
            }
            subwaySeparation = NoLateJourneySubwaySeparationCore(route:input.route,walk:walk)
          }
        }
        if subway?.route == input.route {
          subway?.ingest(observation,trains:input.trains,now:now)
        }
      } else {
        // A train feed gap removes train evidence, not passenger GPS continuity.
        // A previously confirmed ride may still have a measured, in-segment map point.
        // No missing train input can confirm boarding, arrival at a station, or alighting.
        subway?.ingest(observation,trains:[],now:now)
      }
      if core.snapshot.status == .armed {
        stationDeparture?.ingest(observation, armedAt: core.snapshot.armedAt, now: now)
        let trainDeparture = subway.flatMap { core.confirmStationDeparture($0, observation: observation, now: now) }
        let detected = trainDeparture ?? stationDeparture.flatMap { core.confirmStationDeparture($0, observation: observation, now: now) }
        guard let detected else {
          return subway?.snapshot.observedAt == observedAt || (core.snapshot.lastObservationAt == observedAt && previousObservationAt != observedAt)
        }
        stationDeparture = nil
        departure = Self.makeDeparture(binding, occurredAt: detected.observedAt)
      }
      subwaySeparation?.ingest(observation,subway:subway?.snapshot,now:now)
      if !walkingHandoffCommitted { busAccepted = bus?.ingest(observation, now: now) ?? false }
      if !walkingHandoffCommitted, let approach = bus?.snapshot {
        // Same original passenger fix, original vehicle source clocks, same immutable binding.
        // UI cannot supply a phase or a boardingConfirmed flag through this port.
        let priorRide = ride?.snapshot, associatedId = ride?.associatedVehicleId
        let recentRide = ride?.recentConfirmation(now: now)
        ride?.ingest(observation, approach: approach, vehicles: vehicles, now: now)
        separation?.ingest(observation,priorRide:priorRide,associatedId:associatedId,
          recentRide:recentRide,vehicles:vehicles,now:now)
        if ride?.snapshot.phase == "RIDING", let route = finalWalk?.route {
          // A renewed co-riding observation invalidates an uncommitted handoff.
          finalWalk = NoLateJourneyFinalWalkCore(route:route)
        }
        if ride?.snapshot.phase == "RIDING", let route = transferWalk?.route {
          transferWalk = NoLateJourneyTransferWalkCore(route:route)
        }
      }
      finalWalk?.ingest(observation,separation:separation?.snapshot ?? subwaySeparation?.snapshot,now:now)
      transferWalk?.ingest(observation,separation:separation?.snapshot ?? subwaySeparation?.snapshot,now:now)
      if measuredDestinationWalk != nil {
        let liveRide = ride?.snapshot.phase == "RIDING" || subway?.snapshot.phase == "RIDING"
        if finalWalk?.committed == true {
          measuredDestinationWalk = nil
        } else if liveRide || transferWalk?.snapshot.phase == "TRANSFER_WALK" {
          measuredDestinationWalk?.discardMeasuredApproach()
        } else if let departure {
          measuredDestinationWalk?.observeDestinationApproach(observation, departedAt: departure.occurredAtEpochSeconds, now: now)
          if measuredDestinationWalk?.committed == true {
            finalWalk = measuredDestinationWalk
            measuredDestinationWalk = nil
          }
        }
      }
      if walkingHandoffCommitted { ride?.stop() }
      if finalWalk?.arrived == true {
        core.finishNavigation(now:now)
        bus?.stop(now:now); ride?.stop(); subway?.stop(); subwaySeparation?.stop(); separation?.stop(); finalWalk?.stop(); transferWalk?.stop()
      }
    } else if core.snapshot.status.isTerminal { bus?.stop(now: now); ride?.stop(); subway?.stop(); subwaySeparation?.stop(); separation?.stop(); finalWalk?.stop(); transferWalk?.stop() }
    let rideAccepted = ride?.snapshot.phase == "RIDING" && ride?.snapshot.quality == "GOOD"
      && ride?.snapshot.observedAt == observedAt && ride?.snapshot.boardingConfirmed == true
    let walkAccepted = finalWalk?.snapshot.phase == "FINAL_WALK" && finalWalk?.snapshot.observedAt == observedAt
    let transferAccepted = transferWalk?.snapshot.phase == "TRANSFER_WALK" && transferWalk?.snapshot.observedAt == observedAt
    let subwayAccepted = (["RIDING","WAITING"].contains(subway?.snapshot.phase ?? "") && subway?.snapshot.observedAt == observedAt)
      || subway?.passengerSegment?.observedAt == observedAt
    return subwayAccepted || transferAccepted || walkAccepted || rideAccepted || busAccepted || (!core.snapshot.status.isTerminal && core.snapshot.lastObservationAt == observedAt
      && previousObservationAt != observedAt)
  }

  mutating func tick(now: TimeInterval) {
    _ = core.tick(now: now)
    if core.snapshot.status.isTerminal { bus?.stop(now: now); ride?.stop(); subway?.stop(); subwaySeparation?.stop(); separation?.stop(); finalWalk?.stop(); transferWalk?.stop() }
    else { bus?.tick(now: now); ride?.tick(now: now); subway?.tick(now:now); subwaySeparation?.tick(now:now); separation?.tick(now:now); finalWalk?.tick(now:now); transferWalk?.tick(now:now) }
  }
  mutating func stop(now: TimeInterval) { _ = core.stop(now: now); bus?.stop(now: now); ride?.stop(); subway?.stop(); subwaySeparation?.stop(); separation?.stop(); finalWalk?.stop(); transferWalk?.stop() }

  /// Called only with a freshly fenced authenticated transport admission. Repeated equal
  /// leases do not reset history; a changed binding can never replace a live ride.
  mutating func connectRide(_ route: NoLateJourneyBusRideCore.Route, now:Double? = nil) throws {
    let now = now ?? core.snapshot.lastEvaluationAt
    guard let expected = approachForAdmission(now:now), route.approach == expected else { throw Failure.invalidRoute }
    if route.approach.legIndex != bus?.snapshot.route.legIndex {
      // Validate all throwing constructors before replacing any current evidence.
      let nextBus = try NoLateJourneyBusApproachCore(identity:core.snapshot.identity,route:expected,
        armedAt:core.snapshot.armedAt,expiresAt:binding.expiresAtEpochSeconds)
      let nextRide = try Self.prepareRide(route,binding:binding,approach:expected,armedAt:core.snapshot.armedAt)
      retireTransitLeg(now:now)
      bus = nextBus;ride = nextRide
    } else {
      if let ride { guard ride.route == route else { throw Failure.invalidRoute }; return }
      ride = try Self.prepareRide(route, binding: binding, approach: expected, armedAt: core.snapshot.armedAt)
    }
    alightingRoute = Self.prepareAlighting(route, binding: binding, json: routeJSON)
    separation = alightingRoute == nil ? nil : NoLateJourneyBusSeparationCore(route:route)
    finalWalk = alightingRoute == nil ? nil : NoLateJourneyFinalWalkCore.prepare(json:routeJSON,ride:route,
      officialBusAdmission:binding.busProof(at:route.approach.legIndex)).map { NoLateJourneyFinalWalkCore(route:$0) }
    transferWalk = alightingRoute == nil ? nil : NoLateJourneyTransferWalkCore.prepare(json:routeJSON,ride:route,
      officialBusAdmission:binding.busProof(at:route.approach.legIndex), busAdmissions:binding.officialBusAdmissions ?? [],
      subwayAdmissions:binding.officialSubwayAdmissions ?? []).map { NoLateJourneyTransferWalkCore(route:$0) }
  }
  /// Missing/expired vehicle admission is distinct from explicit session revocation.
  mutating func expireRideAdmission() {
    // Vehicle polling intentionally stops once a validated handoff commits. Keep only
    // that in-memory walking state; tick/authentication/stop still fence its lifetime.
    // A subway route has no bus admission. Expiring that absent bus must never
    // discard its independently prepared station-exit and final-walk reducers.
    guard bus != nil, !walkingHandoffCommitted else { return }
    disconnectRide()
  }
  mutating func disconnectRide() { retireEvidence(includingBus:false); ride?.stop(); ride = nil; alightingRoute = nil; separation?.stop(); separation = nil; finalWalk?.stop(); finalWalk = nil; transferWalk?.stop(); transferWalk = nil }
  private mutating func retireTransitLeg(now: Double) {
    retireEvidence(includingBus:true)
    bus?.stop(now:now); bus = nil
    ride?.stop(); ride = nil; alightingRoute = nil
    subway?.stop(); subway = nil; subwayLegCursor = nil
    separation = nil; subwaySeparation = nil
    finalWalk = nil; transferWalk = nil
  }
  private mutating func retireEvidence(includingBus:Bool) {
    let sequences: [Int64] = [includingBus ? (bus?.snapshot.sequence ?? 0) : 0,
      ride?.snapshot.sequence ?? 0, finalWalk?.snapshot.sequence ?? 0,
      transferWalk?.snapshot.sequence ?? 0, includingBus ? (subway?.snapshot.sequence ?? 0) : 0]
    for value in sequences {
      let sum=completedLegSequence.addingReportingOverflow(value)
      completedLegSequence = sum.overflow ? Int64.max : sum.partialValue
    }
  }
  private static func prepareAlighting(_ route: NoLateJourneyBusRideCore.Route?, binding: Binding, json: String) -> NoLateJourneyBusAlightingPolicy.Route? {
    guard let route, binding.savedRouteValidated == true, binding.guidanceEnabled == true else { return nil }
    return NoLateJourneyBusAlightingPolicy.prepare(json:json, ride:route,
      officialBusAdmission:binding.busProof(at:route.approach.legIndex))
  }

  /// Native-only admission port. Caller must establish provider route/direction/shape mapping
  /// independently; a route ID parsed from UI/route JSON alone is NOT such admission.
  /// Runtime intentionally supplies nil until the R1 mapping/vehicle adapter is verified.
  private static func prepareRide(_ route: NoLateJourneyBusRideCore.Route?, binding: Binding,
    approach: NoLateJourneyBusApproachCore.Route?, armedAt: Double) throws -> NoLateJourneyBusRideCore? {
    guard let route else { return nil }
    guard ["SANDBOX", "AUTHENTICATED"].contains(binding.syncScope),
      route.identity == identity(binding), route.approach == approach else { throw Failure.invalidRoute }
    return try NoLateJourneyBusRideCore(route: route, armedAt: armedAt, expiresAt: binding.expiresAtEpochSeconds)
  }

  mutating func acknowledge(eventKey: String, bindingJSON: String, now: TimeInterval) throws {
    let expected = try Self.decodeBinding(bindingJSON, now: now)
    guard expected == binding, let departure, departure.eventKey == eventKey,
          !core.snapshot.status.isTerminal, now < binding.expiresAtEpochSeconds else { throw Failure.acknowledgementMismatch }
    departureAcknowledged = true
  }

  static func decodeBinding(_ json: String, now: TimeInterval) throws -> Binding {
    guard !json.isEmpty, json.utf8.count <= 8_192 else { throw Failure.invalidBinding }
    let binding: Binding
    do { binding = try JSONDecoder().decode(Binding.self, from: Data(json.utf8)) }
    catch { throw Failure.invalidBinding }
    let safe = Int64(9_007_199_254_740_991)
    guard UUID(uuidString: binding.sessionId) != nil, binding.sessionId.utf8.count == 36,
          UUID(uuidString: binding.clientOwnerId) != nil, binding.clientOwnerId.utf8.count == 36,
          !binding.scheduleId.isEmpty, binding.scheduleId.utf8.count <= 32,
          binding.scheduleId.utf8.allSatisfy({ (48...57).contains($0) }),
          (1...safe).contains(binding.generation), (1...safe).contains(binding.routeRevision),
          binding.routeInputDigest.utf8.count == 64,
          binding.routeInputDigest.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }),
          ["SIMULATOR", "DEVICE"].contains(binding.execution),
          (binding.execution == "SIMULATOR" || binding.syncScope == "AUTHENTICATED"),
          ["LOCAL_ONLY", "SANDBOX", "AUTHENTICATED"].contains(binding.syncScope),
          now.isFinite, binding.preparedAtEpochSeconds.isFinite, binding.expiresAtEpochSeconds.isFinite,
          binding.preparedAtEpochSeconds > 0, binding.preparedAtEpochSeconds <= now + 2,
          binding.expiresAtEpochSeconds > binding.preparedAtEpochSeconds,
          binding.expiresAtEpochSeconds - binding.preparedAtEpochSeconds <= (binding.syncScope == "AUTHENTICATED" ? 7200 : 600) else { throw Failure.invalidBinding }
    if binding.syncScope == "AUTHENTICATED" {
      guard let origin = binding.apiOrigin, NoLateJourneyAuthentication.origin(origin) != nil,
        let member = binding.authMemberId, (1...safe).contains(member),
        let login = binding.loginGeneration, (0...safe).contains(login),
        binding.savedRouteValidated == true, binding.guidanceEnabled == true else { throw Failure.invalidBinding }
    }
    let buses = binding.officialBusAdmissions ?? []
    let trains = binding.officialSubwayAdmissions ?? []
    let hasArrays = binding.officialBusAdmissions != nil || binding.officialSubwayAdmissions != nil
    let indices = buses.map(\.busLegIndex) + trains.map(\.subwayLegIndex)
    guard !hasArrays || (binding.officialBusAdmissions != nil && binding.officialSubwayAdmissions != nil
      && binding.officialBusAdmission == nil && binding.officialSubwayAdmission == nil
      && (2...15).contains(indices.count) && Set(indices).count == indices.count
      && buses.map(\.busLegIndex) == buses.map(\.busLegIndex).sorted()
      && trains.map(\.subwayLegIndex) == trains.map(\.subwayLegIndex).sorted()) else { throw Failure.invalidBinding }
    #if targetEnvironment(simulator)
    let proofExecution = binding.execution == "DEVICE" || binding.execution == "SIMULATOR"
    #else
    let proofExecution = binding.execution == "DEVICE"
    #endif
    func validOccurrence(_ index: Int) -> Bool {
      hasArrays ? (1...29).contains(index) && index % 2 == 1 : index == 1
    }
    for official in buses + [binding.officialBusAdmission].compactMap({ $0 }) {
      let span = official.lastStopSequence.subtractingReportingOverflow(official.firstStopSequence)
      guard binding.syncScope == "AUTHENTICATED", proofExecution,
        official.schemaVersion == 1, official.identityEvidence == "OFFICIAL_STOP_SHAPE_CROSSWALK",
        validOccurrence(official.busLegIndex),
        official.routeId.range(of: "^[1-9][0-9]{8}$", options: .regularExpression) != nil,
        !official.direction.isEmpty, official.direction.utf8.count <= 128,
        !official.direction.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }),
        (1...63).contains(official.stationCount), official.firstStopSequence >= 0,
        !span.overflow, span.partialValue == official.stationCount else { throw Failure.invalidBinding }
    }
    if binding.rerouteValidated == true && binding.officialBusAdmission == nil {
      throw Failure.invalidBinding
    }
    for official in trains + [binding.officialSubwayAdmission].compactMap({ $0 }) {
      guard binding.syncScope == "AUTHENTICATED", proofExecution,
        binding.officialBusAdmission == nil, official.schemaVersion == 1,
        official.identityEvidence == "OFFICIAL_STATION_PATH_CROSSWALK",
        validOccurrence(official.subwayLegIndex), (1...63).contains(official.stationCount),
        official.providerRouteId.range(of: "^1000:[0-9]{1,20}$", options: .regularExpression) != nil,
        official.providerRouteId.dropFirst(5).contains(where: { $0 != "0" }),
        official.startRoutingStationId.range(of: "^[0-9]{1,20}$", options: .regularExpression) != nil,
        official.endRoutingStationId.range(of: "^[0-9]{1,20}$", options: .regularExpression) != nil,
        official.startRoutingStationId.contains(where: { $0 != "0" }),
        official.endRoutingStationId.contains(where: { $0 != "0" }),
        official.startRoutingStationId != official.endRoutingStationId else { throw Failure.invalidBinding }
    }
    return binding
  }

  static func digest(_ routeJSON: String) -> String {
    SHA256.hash(data: Data(routeJSON.utf8)).map { String(format: "%02x", $0) }.joined()
  }

  /// A terminal receipt may revoke only its own dormant checkpoint, never a live/new binding.
  static func canReconcileTerminal(expected: Binding, checkpoint: Binding?, live: Binding?, hasLiveSession: Bool) -> Bool {
    !hasLiveSession && (checkpoint == nil || checkpoint == expected) && (live == nil || live == expected)
  }

  private static func prepare(_ routeJSON: String, binding: Binding, now:Double) throws -> NoLateJourneyRouteNormalizer.PreparedWalkingRoute {
    guard routeJSON.utf8.count <= 1_048_576, digest(routeJSON) == binding.routeInputDigest else { throw Failure.invalidRoute }
    let input = try JSONDecoder().decode(NoLateJourneyRouteNormalizer.Input.self,from:Data(routeJSON.utf8))
    let buses = binding.officialBusAdmissions ?? []
    let trains = binding.officialSubwayAdmissions ?? []
    let hasArrays = binding.officialBusAdmissions != nil || binding.officialSubwayAdmissions != nil
    let authenticatedTrainTransfer = binding.syncScope == "AUTHENTICATED" && input.legs.count > 3
      && input.legs.contains { $0.kind == "SUBWAY" }
    if hasArrays || authenticatedTrainTransfer || (binding.execution == "DEVICE" && input.legs.count > 3) {
      guard hasArrays, (5...31).contains(input.legs.count), input.legs.count % 2 == 1,
        input.legs.enumerated().allSatisfy({ $0.offset == $0.element.index &&
          ($0.offset % 2 == 0 ? $0.element.kind == "WALK" : ["BUS","SUBWAY"].contains($0.element.kind)) }),
        buses.map(\.busLegIndex) == input.legs.filter({ $0.kind == "BUS" }).map(\.index),
        trains.map(\.subwayLegIndex) == input.legs.filter({ $0.kind == "SUBWAY" }).map(\.index),
        buses.allSatisfy({ $0.matches(input) }), trains.allSatisfy({ $0.matches(input) }) else { throw Failure.invalidRoute }
    }
    if let proof = binding.officialBusAdmission, input.legs.count != 3 || !proof.matches(input) { throw Failure.invalidRoute }
    if let proof = binding.officialSubwayAdmission, input.legs.count != 3 || !proof.matches(input) { throw Failure.invalidRoute }
    if binding.execution == "DEVICE" && input.legs.count == 3 && input.legs[1].kind == "SUBWAY" &&
        binding.officialSubwayAdmission?.matches(input) != true { throw Failure.invalidRoute }
    if binding.expiresAtEpochSeconds-binding.preparedAtEpochSeconds > 600 &&
        !(binding.rerouteValidated == true && binding.officialBusAdmission != nil) {
      guard input.walkingSnapshot?.schemaVersion == 4 else { throw Failure.invalidRoute }
    }
    if let walking = input.walkingSnapshot { try walking.validate(input:input); try walking.validate(binding:binding,now:now) }
    let prepared = try NoLateJourneyRouteNormalizer.prepareWalkingRoute(json: routeJSON, allowSyntheticSandbox: binding.syncScope == "SANDBOX",
      allowValidatedSavedRoute: ["SANDBOX", "AUTHENTICATED"].contains(binding.syncScope) && binding.savedRouteValidated == true,
      officialBusAdmission: binding.officialBusAdmission,
      officialSubwayAdmission: binding.officialSubwayAdmission, busAdmissions: buses, subwayAdmissions: trains)
    guard prepared.routeRevision == binding.routeRevision else { throw Failure.invalidRoute }
    return prepared
  }

  private static func identity(_ binding: Binding) -> Core.Identity {
    .init(sessionId: binding.sessionId, generation: binding.generation, routeRevision: binding.routeRevision, epoch: 1)
  }

  private static func makeDeparture(_ binding: Binding, occurredAt: TimeInterval) -> Departure {
    Departure(schemaVersion: 1, sessionId: binding.sessionId, scheduleId: binding.scheduleId,
      generation: binding.generation, routeRevision: binding.routeRevision, clientOwnerId: binding.clientOwnerId,
      routeInputDigest: binding.routeInputDigest,
      eventKey: "\(binding.sessionId):\(binding.generation):\(binding.routeRevision):AUTO_DEPARTURE",
      sequence: 1, type: "AUTO_DEPARTURE", occurredAtEpochSeconds: (occurredAt * 1_000).rounded() / 1_000,
      execution: binding.execution)
  }
}

/// A good location must not hide storage, permission, binding, or acknowledgement failures.
enum NoLateJourneyAutomaticLocationErrorPolicy {
  /// Explicit stop no longer consumes locations. Keep persistent failures visible;
  /// revocation can still replace this result with AUTOMATIC_REVOCATION_FAILED.
  static func afterExplicitStop(_ error: String?) -> String? {
    error == "LOCATION_TEMPORARILY_UNAVAILABLE" ? nil : error
  }
  static func afterCommittedObservation(_ error: String?, acceptedFreshObservation: Bool) -> String? {
    acceptedFreshObservation && error == "LOCATION_TEMPORARILY_UNAVAILABLE" ? nil : error
  }
}
