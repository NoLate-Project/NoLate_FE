import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useScheduleSaveAdvertising } from '../src/modules/advertising/useScheduleSaveAdvertising';
import { showScheduleSavedInterstitialIfEligible } from '../src/modules/advertising/routeDetailInterstitial';
jest.mock('../src/modules/advertising/routeDetailInterstitial', () => ({ primeRouteDetailAdvertising: jest.fn().mockResolvedValue(undefined), showScheduleSavedInterstitialIfEligible: jest.fn().mockResolvedValue('skipped') }));
let events: ReturnType<typeof useScheduleSaveAdvertising>;
function Host({ focused = true, visible = false }) { events = useScheduleSaveAdvertising(focused, visible); return null; }
describe('schedule save ad completion', () => {
    let tree: TestRenderer.ReactTestRenderer;
    beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); act(() => { tree = TestRenderer.create(<Host visible />); }); });
    afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); });
    test('cancel never requests an ad; successful save waits until editor closes and only fires once', () => {
        act(() => { events.closed(); jest.advanceTimersByTime(32); });
        expect(showScheduleSavedInterstitialIfEligible).not.toHaveBeenCalled();
        act(() => events.saved());
        expect(showScheduleSavedInterstitialIfEligible).not.toHaveBeenCalled();
        act(() => { tree.update(<Host />); });
        act(() => { events.closed(); events.closed(); jest.advanceTimersByTime(32); });
        expect(showScheduleSavedInterstitialIfEligible).toHaveBeenCalledTimes(1);
    });
    test('leaving the calendar cancels a pending opportunity', () => {
        act(() => events.saved());
        act(() => tree.update(<Host focused={false} />));
        act(() => { events.closed(); jest.advanceTimersByTime(32); });
        expect(showScheduleSavedInterstitialIfEligible).not.toHaveBeenCalled();
    });
    test('a newly opened editor prevents a delayed ad', () => {
        act(() => events.saved());
        act(() => { events.closed(); jest.advanceTimersByTime(32); });
        expect(showScheduleSavedInterstitialIfEligible).not.toHaveBeenCalled();
    });
});
