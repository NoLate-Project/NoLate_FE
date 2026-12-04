import { useEffect, useState } from 'react';
import { getAutomaticJourneySnapshot, subscribeAutomaticJourney, type AutomaticJourneySnapshot } from './automaticJourney';
import { useSavedJourneyBinding } from './useSavedJourneyBinding';
import type { JourneyRouteInput } from './journeyRouteInput';
import type { RouteInfo } from '../schedule/routeInfo';
import { presentSavedJourneyGuidance } from './savedJourneyGuidance';
import { presentSavedJourneyRoutePosition } from './savedJourneyRoutePosition';
import { presentSavedJourneyStage } from './savedJourneyStage';
import { presentSavedJourneyRouteLayout } from './savedJourneyRouteLayout';
import {getAutomaticJourneyTrialInput} from './automaticJourneyTrial';

/** Read-only. No location/HTTP/phase changes, including on mounting and unmounting. */
export function useSavedJourneyGuidanceView(input: JourneyRouteInput | null, scheduleId: string,
    timetable?: RouteInfo, timeZone?: string | null) {
    const binding = useSavedJourneyBinding(input, scheduleId);
    const eligible = binding?.savedRouteValidated === true && binding.guidanceEnabled === true && binding.scheduleId === scheduleId;
    const [snapshot, setSnapshot] = useState<AutomaticJourneySnapshot | null>(null);
    const [, tick] = useState(0);
    const sessionId = binding?.sessionId;
    const generation = binding?.generation;
    const digest = binding?.routeInputDigest;
    useEffect(() => {
        setSnapshot(null);
        if (!eligible) return;
        let active = true, revision = 0;
        const remove = subscribeAutomaticJourney(value => { ++revision; if (active) setSnapshot(value); });
        getAutomaticJourneySnapshot().then(value => { if (active && revision === 0) setSnapshot(value); }).catch(() => undefined);
        const timer = setInterval(() => tick(value => value + 1), 1000);
        return () => { active = false; remove(); clearInterval(timer); };
    }, [eligible, sessionId, generation, digest]);
    const now = Date.now() / 1000;
    const value = eligible ? presentSavedJourneyGuidance(snapshot, binding, now) : null;
    // Native replacement events can arrive before JS installs the committed route JSON.
    // Read the current route on each render so the later sync publication replaces that
    // transient old input even though the binding digest has already changed.
    const resolved = input && eligible ? getAutomaticJourneyTrialInput(input, digest) : null;
    const position = eligible && resolved ? presentSavedJourneyRoutePosition(snapshot, binding, resolved, now) : null;
    const stage = eligible && resolved ? presentSavedJourneyStage(snapshot, binding, resolved, now, timetable, timeZone) : null;
    const layout = eligible && resolved ? presentSavedJourneyRouteLayout(snapshot, binding, resolved) : null;
    return { snapshot, value, position, stage, layout, eligible, binding, input: resolved };
}
