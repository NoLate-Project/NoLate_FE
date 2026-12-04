import React from 'react';
import RouteStepTimeline from '../schedule/components/route/RouteStepTimeline';
import type { RouteStepTimelineProps } from '../schedule/components/route/RouteStepTimeline.helpers';
import type { JourneyRouteInput } from './journeyRouteInput';
import { savedJourneyTimelineHighlight, savedJourneyTimelineNames } from './savedJourneyStage';
import { useSavedJourneyGuidanceView } from './useSavedJourneyGuidanceView';

type GuidanceTimelineProps = RouteStepTimelineProps & {
    input: JourneyRouteInput | null; scheduleId: string;
    guidance?: Pick<ReturnType<typeof useSavedJourneyGuidanceView>, 'eligible' | 'stage' | 'value'>;
};

/** A map-selection highlight is not journey progress. Only engine evidence sets this marker. */
export function SavedJourneyRouteTimeline({ input, scheduleId, guidance, ...props }: GuidanceTimelineProps) {
    const observed = useSavedJourneyGuidanceView(guidance ? null : input, scheduleId);
    const { eligible, stage, value } = guidance ?? observed;
    const highlight = savedJourneyTimelineHighlight(stage, input, props.routeInfo);
    const currentStepIndex = highlight
        ? props.routeInfo.steps.findIndex(step => step.id === highlight.stepId)
        : -1;
    const firstArrivalStepIndex = currentStepIndex < 0
        ? 0
        : currentStepIndex + (value?.phase === 'RIDING' ? 1 : 0);
    return <RouteStepTimeline {...props} currentGuidance={highlight}
        stepDisplayNames={eligible ? savedJourneyTimelineNames(input, props.routeInfo) : undefined}
        firstArrivalStepIndex={firstArrivalStepIndex} />;
}
