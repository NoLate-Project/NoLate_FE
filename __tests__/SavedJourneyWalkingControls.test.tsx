import React from 'react';
import { StyleSheet } from 'react-native';
import TestRenderer,{act,type ReactTestRenderer} from 'react-test-renderer';
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
import {SavedJourneyTrialControls} from '../src/modules/journey/SavedJourneyTrialControls';
import {savedJourneyProviderFixture} from '../test-support/savedJourneyProviderFixture';
const mockContext=jest.fn(),mockIssue=jest.fn(),mockTrial=jest.fn(),mockNotice=jest.fn(),mockPermission=jest.fn(),mockBinding=jest.fn();
jest.mock('../src/modules/journey/automaticJourney',()=>({...jest.requireActual('../src/modules/journey/automaticJourney'),
    configureAutomaticJourneyNoticeMode:(...args:unknown[])=>mockNotice(...args)}));
jest.mock('../src/modules/notification/pushPermission',()=>({requestPushNotificationPermission:()=>mockPermission()}));
jest.mock('../src/api/env',()=>({getEnv:()=>{throw new Error('NO_KEYS');}}));
jest.mock('../src/modules/journey/useAutomaticJourneyTrial',()=>({useAutomaticJourneyTrial:(...args:unknown[])=>mockTrial(...args)}));
jest.mock('../src/modules/journey/automaticJourneyTrial',()=>({getAutomaticJourneyTrialBinding:()=>mockBinding()}));
jest.mock('../src/modules/journey/serverWalkingSnapshot',()=>({...jest.requireActual('../src/modules/journey/serverWalkingSnapshot'),
    requestWalkingContext:(...args:unknown[])=>mockContext(...args),requestSavedRouteWalkingSnapshot:(...args:unknown[])=>mockIssue(...args)}));
const context={scheduleId:9001,routeRevision:4,routeFingerprint:'a'.repeat(64)};
function setup(){
    const f=savedJourneyProviderFixture(),now=Date.now();
    const snapshot={...context,snapshotId:'12345678-1234-1234-1234-123456789abc',memberId:7,loginGeneration:2,
        issuedAtMs:now,expiresAtMs:now+300000,navigationReady:false,
        walks:[0,2].map(i=>({legIndex:i,provider:'tmap',points:f.input.legs[i].coordinates.map(p=>({lat:p!.latitude,lng:p!.longitude}))}))};
    return {...f,snapshot};
}
beforeEach(()=>{jest.clearAllMocks();mockBinding.mockReturnValue(null);mockContext.mockResolvedValue(context);mockTrial.mockReturnValue({snapshot:{status:'IDLE'},sync:{errorCode:null},
    running:false,pending:false,canAssess:true,canPrepare:false,consented:false,eligible:false,assess:jest.fn(),prepare:jest.fn()});});
const schedule={scheduleId:'9001',memberId:7};
const ownedBinding={scheduleId:'9001',sessionId:'synthetic',syncScope:'AUTHENTICATED',
    savedRouteValidated:true,guidanceEnabled:true,authMemberId:7};
test.each([false, true])('unsupported ride shows its route without offering live guidance (departure=%s)', async departure => {
    const fixture = setup();
    const legs = fixture.input.legs.map((leg, index) => index === 1 ? {...leg, kind: 'ETC' as const} : leg);
    mockTrial.mockReturnValue({snapshot: {status: 'IDLE', enabled: true}, sync: {}, running: false, pending: false});
    const request = {scope: 'saved', signal: new AbortController().signal, claimed: false};
    let view!: ReactTestRenderer;
    await act(async () => {
        view = TestRenderer.create(<SavedJourneyTrialControls input={{...fixture.input, legs}} savedRoute={fixture.route}
            authenticatedSchedule={schedule} autoPrepareRoute={departure} departureRequest={departure ? request : undefined} />);
    });
    expect(view.root.findAllByProps({testID: 'saved-detail-starting'})).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).toContain('이 경로는 실시간 길안내를 지원하지 않아요.');
    expect(JSON.stringify(view.toJSON())).not.toContain('이동하면 출발을 감지');
    expect(view.root.findAllByProps({testID: 'saved-detail-guidance-heading'})).toHaveLength(0);
    expect(mockContext).not.toHaveBeenCalled();
    act(() => view.unmount());
});
test.each([false, true])('walking retry resumes only an outstanding explicit departure (cancelled=%s)', async cancelled => {
    const fixture = setup();
    mockIssue.mockRejectedValueOnce(new Error('PROVIDER_BUSY')).mockResolvedValueOnce(fixture.snapshot);
    const startFromDeparture = jest.fn();
    mockTrial.mockReturnValue({snapshot: {status: 'IDLE', enabled: true}, sync: {}, running: false,
        eligible: true, assessment: {}, canStartSelectedRoute: true, startFromDeparture});
    const controller = new AbortController();
    const request = {scope: 'saved', signal: controller.signal, claimed: false};
    let view!: ReactTestRenderer;
    await act(async () => { view = TestRenderer.create(<SavedJourneyTrialControls
        input={fixture.input} savedRoute={fixture.route} authenticatedSchedule={schedule}
        autoPrepareRoute departureRequest={request} />); });
    const output = JSON.stringify(view.toJSON());
    expect(output).toContain('도보 경로를 불러오지 못했어요.');
    expect(output).not.toContain('이동하면 출발을 감지');
    expect(view.root.findAllByProps({testID: 'saved-detail-unsupported'})).toHaveLength(0);
    expect(startFromDeparture).not.toHaveBeenCalled();
    if (cancelled) controller.abort();
    const retry = view.root.findByProps({testID: 'saved-detail-connect-walking'});
    expect(retry.props.accessibilityLabel).toBe('도보 경로 다시 시도');
    await act(async () => { retry.props.onPress(); });
    expect(mockIssue).toHaveBeenCalledTimes(2);
    expect(startFromDeparture).toHaveBeenCalledTimes(cancelled ? 0 : 1);
    act(() => view.unmount());
});
test('a confirmed transfer drops a recovered network warning, preserves current failures and isolates diagnostics', async () => {
    const f = setup();
    const now = Math.floor(Date.now() / 1000);
    const binding = {...ownedBinding, generation: 1, routeRevision: 4, routeInputDigest: 'a'.repeat(64),
        preparedAtEpochSeconds: now - 30, expiresAtEpochSeconds: now + 600};
    const snapshot = {enabled: true, status: 'ACTIVE', sessionId: binding.sessionId, routeRevision: 4,
        departureAcknowledged: true, pendingDeparture: null, guidance: {...binding, schemaVersion: 5, sequence: 12,
            status: 'ACTIVE', phase: 'TRANSFER_WALK', activeLegIndex: 2, quality: 'GOOD',
            observedAt: now, validUntil: now + 15, walkProgress: 0.4, boardingConfirmed: false}};
    mockBinding.mockReturnValue(binding);
    const transient = 'AUTOMATIC_SERVER_UNAVAILABLE';
    const state = {running: true, pending: false, errorCode: transient, snapshot,
        sync: {status: 'ACKNOWLEDGED', errorCode: transient}};
    mockTrial.mockReturnValue(state);
    const screen = (diagnostics = false) => <SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} showDiagnostics={diagnostics}/>;
    let view!: ReactTestRenderer;
    await act(async () => {view = TestRenderer.create(screen());});
    expect(view.root.findAllByProps({testID: 'saved-detail-runtime-error'})).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).not.toContain(transient);

    mockTrial.mockReturnValue({...state, sync: {status: 'RETRY_WAIT', errorCode: transient}});
    await act(async () => view.update(screen()));
    expect(JSON.stringify(view.toJSON())).toContain('서버에 연결하지 못했어요');
    expect(JSON.stringify(view.toJSON())).not.toContain(transient);

    mockTrial.mockReturnValue({...state, snapshot: {...snapshot, lastErrorCode: 'LOCATION_PERMISSION_DENIED'}});
    await act(async () => view.update(screen()));
    expect(JSON.stringify(view.toJSON())).toContain('위치 접근을 허용해 주세요');
    expect(JSON.stringify(view.toJSON())).not.toContain('LOCATION_PERMISSION_DENIED');
    await act(async () => view.update(screen(true)));
    expect(view.root.findByProps({testID: 'saved-detail-diagnostics'})).toBeDefined();
    expect(JSON.stringify(view.toJSON())).toContain(transient);
    act(() => view.unmount());
});
test('an existing checkpoint protects the owned walking route and requires explicit consent to resume',async()=>{
    const f=setup();let view!:ReactTestRenderer;
    const restoreSaved=jest.fn(),setConsented=jest.fn();
    const state={running:false,pending:false,consented:false,snapshot:{status:'IDLE',checkpointAvailable:true},
        sync:{errorCode:null,checkpointState:'CURRENT'},savedCheckpoint:{...schedule,sessionId:'retained'},
        canConsentToSavedRestore:true,canRestoreSaved:false,restoreSaved,setConsented};
    const render=()=> <SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} autoPrepareRoute/>;
    mockTrial.mockReturnValue(state);
    await act(async()=>{view=TestRenderer.create(render());});
    expect(mockContext).not.toHaveBeenCalled();expect(mockIssue).not.toHaveBeenCalled();
    expect(view.root.findAllByProps({testID:'saved-detail-prepare'})).toHaveLength(0);
    expect(view.root.findByProps({testID:'saved-detail-restore-consent'}).props.accessibilityLabel)
        .toBe('길안내 중 위치 사용에 동의합니다');
    expect(JSON.stringify(view.toJSON())).not.toContain('이 일정의 이전 안내를 이어갈 수 있어요.');
    await act(async()=>view.root.findByProps({testID:'saved-detail-restore'}).props.onPress());
    expect(restoreSaved).not.toHaveBeenCalled();
    await act(async()=>view.root.findByProps({testID:'saved-detail-restore-consent'}).props.onPress());
    expect(setConsented).toHaveBeenCalledWith(true);
    mockTrial.mockReturnValue({...state,consented:true,canRestoreSaved:true});
    await act(async()=>view.update(render()));
    await act(async()=>view.root.findByProps({testID:'saved-detail-restore'}).props.onPress());
    expect(restoreSaved).toHaveBeenCalledTimes(1);
    expect(mockIssue).not.toHaveBeenCalled();act(()=>view.unmount());
});
test('running detail distinguishes selected voice channel from unavailable lock-screen permission',async()=>{
    const f=setup();let view!:ReactTestRenderer;
    mockBinding.mockReturnValue({scheduleId:'9001',sessionId:'synthetic',syncScope:'AUTHENTICATED',savedRouteValidated:true,guidanceEnabled:true,authMemberId:7});
    mockTrial.mockReturnValue({running:true,pending:false,sync:{errorCode:null},snapshot:{status:'ACTIVE',sessionId:'synthetic',
        guidanceNoticeMode:'VOICE_AND_NOTIFICATIONS',guidanceNoticePermission:'NOT_DETERMINED_LOCK_UNSUPPORTED_ALERT_UNSUPPORTED'}});
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule} isDark/>);});
    const text=JSON.stringify(view.toJSON());expect(text).toContain('전경 음성 + 알림');expect(text).toContain('잠금 화면 안내를 받을 수 없어요');
    for (const id of ['saved-detail-notice-channel', 'saved-detail-notice-availability']) {
        expect(StyleSheet.flatten(view.root.findByProps({ testID: id }).props.style).color).toBe('#BCC8D7');
    }
    expect(text).not.toContain('잠금·무음에서는 알림');expect(text).not.toContain('준비는 출발이 아닙니다');
    expect(view.root.findAllByProps({testID:'saved-guidance-notice-expand'})).toHaveLength(0);
    expect(mockPermission).not.toHaveBeenCalled();act(()=>view.unmount());
});
test.each(['ARMED','ACTIVE'])('route header owns the running %s status without hiding the stop control',async status=>{
    const f=setup();let view!:ReactTestRenderer;
    mockBinding.mockReturnValue({scheduleId:'9001',sessionId:'synthetic',syncScope:'AUTHENTICATED',savedRouteValidated:true,guidanceEnabled:true,authMemberId:7});
    mockTrial.mockReturnValue({running:true,pending:false,sync:{errorCode:null},snapshot:{status,sessionId:'synthetic',guidanceNoticeMode:'OFF'}});
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} statusShownInRouteHeader/>);});
    expect(view.root.findAllByProps({testID:'saved-detail-guidance-heading'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID:'saved-detail-stop'}).length).toBeGreaterThan(0);
    expect(view.root.findAllByProps({testID:'saved-detail-notice-channel'}).length).toBeGreaterThan(0);
    act(()=>view.unmount());
});
test('insufficient navigation credential lifetime is explained without claiming GPS has started',async()=>{
    const f=setup();let view!:ReactTestRenderer;
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)?.value,running:false,pending:false,sync:{errorCode:null},
        errorCode:'AUTOMATIC_AUTH_LIFETIME_INSUFFICIENT',snapshot:{status:'IDLE'}});
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}/>);});
    expect(JSON.stringify(view.toJSON())).toContain('위치 안내는 시작하지 않았어요');
    expect(mockContext).not.toHaveBeenCalled();expect(mockNotice).not.toHaveBeenCalled();act(()=>view.unmount());
});
test('actual detail owns a collapsed explicit notice selection and fences preparation while it is pending',async()=>{
    const f=setup();let view!:ReactTestRenderer;let done!:()=>void;
    const prepare=jest.fn();
    mockNotice.mockImplementation(()=>new Promise<void>(resolve=>{done=resolve;}));
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)?.value,running:false,pending:false,sync:{errorCode:null},
        snapshot:{status:'IDLE',guidanceNoticeMode:'OFF'},canAssess:true,canPrepare:true,prepare,refresh:jest.fn().mockResolvedValue(undefined)});
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}/>);});
    expect(mockNotice).not.toHaveBeenCalled();expect(mockPermission).not.toHaveBeenCalled();
    expect(view.root.findAllByProps({testID:'saved-guidance-notice-options'})).toHaveLength(0);
    await act(async()=>view.root.findByProps({testID:'saved-guidance-notice-expand'}).props.onPress());
    await act(async()=>view.root.findByProps({testID:'saved-guidance-notice-voice'}).props.onPress());
    expect(view.root.findByProps({testID:'saved-detail-prepare'}).props.disabled).toBe(true);
    await act(async()=>view.root.findByProps({testID:'saved-detail-prepare'}).props.onPress());expect(prepare).not.toHaveBeenCalled();
    await act(async()=>done());
    expect(view.root.findByProps({testID:'saved-detail-prepare'}).props.disabled).toBe(false);
    expect(mockNotice).toHaveBeenCalledWith('VOICE_AND_NOTIFICATIONS');expect(mockPermission).not.toHaveBeenCalled();
    act(()=>view.unmount());
});
test.each(['ARMED','ACTIVE'])('expired admission does not falsely reject an existing %s session in the UI',async status=>{
    const f=setup();
    mockBinding.mockReturnValue(ownedBinding);
    const input={...f.input,walkingSnapshot:{...f.snapshot,schemaVersion:3 as const,transitProvider:'odsay' as const,
        walkProvider:'tmap' as const,reason:'TRANSIT_ADMISSION_PENDING' as const,navigationReady:false as const,
        issuedAtMs:Date.now()-301000,expiresAtMs:Date.now()-1000,navigationExpiresAtMs:Date.now()+599000,
        walks:f.snapshot.walks.map(w=>({...w,provider:'tmap' as const}))}};
    const render=()=> <SavedJourneyTrialControls input={input} savedRoute={f.route} authenticatedSchedule={schedule}/>;
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)?.value,running:true,pending:false,
        snapshot:{status,sessionId:'synthetic',lastErrorCode:'SAVED_SESSION_VALIDATION_REJECTED'},sync:{errorCode:null}});
    let view!:ReactTestRenderer;await act(async()=>{view=TestRenderer.create(render());});
    expect(view.root.findAllByProps({testID:'saved-detail-unsupported'})).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).toContain('저장한 길안내를 확인하지 못했어요. 일정에서 경로를 다시 선택해 주세요.');
    expect(JSON.stringify(view.toJSON())).not.toContain('SAVED_SESSION_VALIDATION_REJECTED');
    expect(view.root.findAllByProps({testID:'saved-detail-prepare'})).toHaveLength(0);
    // This changes display only: expired input still blocks NEW admission.
    expect(mockTrial.mock.calls.at(-1)![2]).toBe(true);
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,running:false,snapshot:{status:'IDLE'}});
    await act(async()=>view.update(render()));
    expect(view.root.findAllByProps({testID:'saved-detail-unsupported'}).length).toBeGreaterThan(0);
    act(()=>view.unmount());
});
test.each([3,5,7,31])('alternating %i-leg bus route offers explicit walking connection without fetching or arming on mount',async count=>{
    const f=setup();
    const input={...f.input,legs:Array.from({length:count},(_,index)=>({...f.input.legs[index%2],index}))};
    let view!:ReactTestRenderer;
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={input} savedRoute={f.route} authenticatedSchedule={schedule}/>);});
    expect(view.root.findAllByProps({testID:'saved-detail-connect-walking'}).length).toBeGreaterThan(0);
    expect(mockContext).not.toHaveBeenCalled();expect(mockIssue).not.toHaveBeenCalled();
    expect(mockTrial.mock.results.at(-1)!.value.prepare).not.toHaveBeenCalled();
    act(()=>view.unmount());
});
test('explicit connection only supplies separate paths; mount never fetches, arms or advances a phase',async()=>{
    const f=setup();mockIssue.mockResolvedValue(f.snapshot);let view!:ReactTestRenderer;
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}/>);});
    expect(mockContext).not.toHaveBeenCalled();expect(mockIssue).not.toHaveBeenCalled();
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    expect(view.root.findAllByProps({testID:'saved-detail-walking-connected'}).length).toBeGreaterThan(0);
    const connected=mockTrial.mock.calls.at(-1)![0];expect(connected.routeRevision).toBe(4);expect(connected.legs).toEqual(f.input.legs);
    expect(connected.walkingSnapshot.navigationReady).toBe(false);
    expect(mockTrial.mock.results.at(-1)!.value.prepare).not.toHaveBeenCalled();
    act(()=>view.unmount());
});
test('connected detail changes its copy after GPS has actually started the owned session',async()=>{
    const f=setup();mockIssue.mockResolvedValue(f.snapshot);let view!:ReactTestRenderer;
    const render=()=> <SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}/>;
    await act(async()=>{view=TestRenderer.create(render());});
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    expect(JSON.stringify(view.toJSON())).toContain('도보 경로 준비 완료');
    mockBinding.mockReturnValue({scheduleId:'9001',sessionId:'synthetic',syncScope:'AUTHENTICATED',savedRouteValidated:true,guidanceEnabled:true,authMemberId:7});
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,running:true,pending:false,
        snapshot:{status:'ACTIVE',sessionId:'synthetic',guidanceNoticeMode:'OFF'},sync:{errorCode:null}});
    await act(async()=>view.update(render()));
    const active=JSON.stringify(view.toJSON());
    expect(active).toContain('도보 경로로 안내 중이에요');
    expect(active).not.toContain('도보 경로 준비 완료');
    expect(active).not.toContain('준비는 출발이 아닙니다');
    act(()=>view.unmount());
});
test('changing route during connection discards late geometry and clears pending presentation',async()=>{
    const f=setup();let resolve!:(v:unknown)=>void;mockIssue.mockReturnValue(new Promise(r=>{resolve=r;}));let view!:ReactTestRenderer;
    const render=(input:typeof f.input)=><SavedJourneyTrialControls input={input} savedRoute={f.route} authenticatedSchedule={schedule}/>;
    await act(async()=>{view=TestRenderer.create(render(f.input));});
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    const changed={...f.input,routeRevision:2};await act(async()=>view.update(render(changed)));
    expect(view.root.findByProps({testID:'saved-detail-connect-walking'}).props.accessibilityLabel).toBe('도보 경로 준비');
    await act(async()=>resolve(f.snapshot));
    expect(view.root.findAllByProps({testID:'saved-detail-walking-connected'})).toHaveLength(0);
    expect(mockTrial.mock.calls.at(-1)![0]).toBe(changed);act(()=>view.unmount());
});
test('failed replacement removes the previous connected input and never falls back to stale paths',async()=>{
    const f=setup();mockIssue.mockResolvedValueOnce(f.snapshot).mockRejectedValueOnce(new Error('PRIVATE_BODY'));let view!:ReactTestRenderer;
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}/>);});
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    expect(view.root.findAllByProps({testID:'saved-detail-walking-connected'})).toHaveLength(0);
    expect(mockTrial.mock.calls.at(-1)![0]).toBe(f.input);expect(JSON.stringify(view.toJSON())).not.toContain('PRIVATE_BODY');
    act(()=>view.unmount());
});
test.each(['STOPPED','EXPIRED'])('terminal %s clears connected input once and permits a fresh explicit connection',async status=>{
    const f=setup();mockIssue.mockResolvedValue(f.snapshot);let view!:ReactTestRenderer;
    const render=()=> <SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}/>;
    await act(async()=>{view=TestRenderer.create(render());});
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    mockBinding.mockReturnValue(ownedBinding);
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,snapshot:{status,sessionId:'synthetic',lastErrorCode:status==='STOPPED'?'SAVED_SESSION_VALIDATION_REJECTED':null}});
    await act(async()=>view.update(render()));
    expect(view.root.findAllByProps({testID:'saved-detail-walking-connected'})).toHaveLength(0);
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    expect(view.root.findAllByProps({testID:'saved-detail-walking-connected'}).length).toBeGreaterThan(0);
    act(()=>view.unmount());
});
test('terminal callback runs once per terminal state even when snapshots refresh',async()=>{
    const f=setup(),ended=jest.fn();let view!:ReactTestRenderer;
    const render=()=> <SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule} onTrialEnded={ended}/>;
    await act(async()=>{view=TestRenderer.create(render());});
    const terminal=(status:string)=>({status,sessionId:'synthetic',lastErrorCode:null});
    mockBinding.mockReturnValue(ownedBinding);
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,snapshot:terminal('STOPPED')});
    await act(async()=>view.update(render()));
    expect(ended).toHaveBeenCalledTimes(1);
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,snapshot:terminal('STOPPED')});
    await act(async()=>view.update(render()));
    expect(ended).toHaveBeenCalledTimes(1);
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,snapshot:terminal('EXPIRED')});
    await act(async()=>view.update(render()));
    expect(ended).toHaveBeenCalledTimes(2);
    act(()=>view.unmount());
});
test('internal diagnostics allow only bounded codes and counts, no location or credentials',async()=>{
    const f=setup();let view!:ReactTestRenderer;
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)?.value,running:false,pending:false,sync:{errorCode:null,pendingStopCount:2},
        snapshot:{status:'IDLE',ridePhase:'PRIVATE token',rideReason:'SAME_VEHICLE',rideEvidenceCount:3,separationEvidenceCount:Infinity,
            accessToken:'DO_NOT_RENDER',latitude:37.5,longitude:126.9}});
    await act(async()=>{view=TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule} showDiagnostics/>);});
    const output=JSON.stringify(view.toJSON());expect(output).toContain('SAME_VEHICLE');expect(output).not.toContain('PRIVATE token');
    expect(output).not.toContain('DO_NOT_RENDER');expect(output).not.toContain('37.5');expect(output).not.toContain('Infinity');
    act(()=>view.unmount());
});
test.each(['DESTINATION_ARRIVED','STOPPED','EXPIRED'])('normal terminal %s clears old walking connection without reporting a failure',async qualityReason=>{
    const f=setup();mockIssue.mockResolvedValue(f.snapshot);let view!:ReactTestRenderer;
    const render=()=> <SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}/>;
    await act(async()=>{view=TestRenderer.create(render());});
    await act(async()=>{view.root.findByProps({testID:'saved-detail-connect-walking'}).props.onPress();});
    mockBinding.mockReturnValue(ownedBinding);
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,snapshot:{status:qualityReason==='EXPIRED'?'EXPIRED':'STOPPED',sessionId:'synthetic',qualityReason,lastErrorCode:null}});
    await act(async()=>view.update(render()));
    expect(view.root.findAllByProps({testID:'saved-detail-walking-connected'})).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).not.toContain('도보 경로를 연결하지 못했어요');
    act(()=>view.unmount());
});
test('only the owned session can report arrival and it reports the terminal transition once', async () => {
    const f=setup(); let view!:ReactTestRenderer;
    const onTrialEnded=jest.fn();
    const render=()=> <SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} onTrialEnded={onTrialEnded} />;
    mockBinding.mockReturnValue(null);
    mockTrial.mockReturnValue({running:false,pending:false,sync:{errorCode:null},
        snapshot:{status:'STOPPED',sessionId:'another-session',qualityReason:'DESTINATION_ARRIVED'}});
    await act(async()=>{view=TestRenderer.create(render());});
    expect(onTrialEnded).not.toHaveBeenCalled();
    mockBinding.mockReturnValue({scheduleId:'9001',sessionId:'owned-session',syncScope:'AUTHENTICATED',
        savedRouteValidated:true,guidanceEnabled:true,authMemberId:7});
    mockTrial.mockReturnValue({running:true,pending:false,sync:{errorCode:null},
        snapshot:{status:'ACTIVE',sessionId:'owned-session'}});
    await act(async()=>view.update(render()));
    mockBinding.mockReturnValue(null);
    mockTrial.mockReturnValue({running:false,pending:false,sync:{errorCode:null},
        snapshot:{status:'STOPPED',sessionId:'owned-session',qualityReason:'DESTINATION_ARRIVED'}});
    await act(async()=>view.update(render()));
    expect(onTrialEnded).toHaveBeenCalledTimes(1);
    expect(onTrialEnded).toHaveBeenCalledWith({status:'STOPPED',reason:'DESTINATION_ARRIVED'});
    await act(async()=>view.update(render()));
    expect(onTrialEnded).toHaveBeenCalledTimes(1);
    act(()=>view.unmount());
});
test('arrival leaves the inline saved route without a duplicate route action or preparation flow', async () => {
    const f = setup(); let view!: ReactTestRenderer;
    mockBinding.mockReturnValue({scheduleId:'9001',sessionId:'synthetic',syncScope:'AUTHENTICATED',
        savedRouteValidated:true,guidanceEnabled:true,authMemberId:7});
    const render = () => <SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} statusShownInRouteHeader />;
    mockTrial.mockReturnValue({running:true,pending:false,sync:{errorCode:null},
        snapshot:{status:'ACTIVE',sessionId:'synthetic'}});
    await act(async () => { view=TestRenderer.create(render()); });
    mockTrial.mockReturnValue({...mockTrial.mock.results.at(-1)!.value,running:false,
        snapshot:{status:'STOPPED',sessionId:'synthetic',qualityReason:'DESTINATION_ARRIVED'}});
    await act(async () => view.update(render()));
    const output=JSON.stringify(view.toJSON());
    expect(view.root.findAllByProps({testID:'saved-detail-guidance-heading'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID:'saved-detail-connect-walking'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID:'saved-detail-unsupported'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID:'saved-detail-provider-preflight'})).toHaveLength(0);
    expect(output).not.toContain('위치 안내 준비');
    expect(output).not.toContain('저장한 경로는 계속 볼 수 있어요.');
    expect(view.root.findAllByProps({testID:'saved-detail-view-saved-route'})).toHaveLength(0);
    act(() => view.unmount());
});

// The initial fix is not an error banner; losing location after departure still is.
test.each([
    ['ARMED', 'LOCATION_TEMPORARILY_UNAVAILABLE', null],
    ['ACTIVE', 'LOCATION_TEMPORARILY_UNAVAILABLE', '현재 위치를 찾지 못했어요'],
    ['ARMED', 'LOCATION_PERMISSION_DENIED', '위치 접근을 허용해 주세요'],
])('location feedback distinguishes initial fix from failure: %s / %s', async (status, errorCode, message) => {
    const f = setup();
    mockBinding.mockReturnValue(ownedBinding);
    mockTrial.mockReturnValue({running: true, pending: false, sync: {},
        snapshot: {status, sessionId: 'synthetic', lastErrorCode: errorCode}});
    let view!: ReactTestRenderer;
    await act(async () => {view = TestRenderer.create(<SavedJourneyTrialControls input={f.input}
        savedRoute={f.route} authenticatedSchedule={schedule} statusShownInRouteHeader/>);});
    const errors = view.root.findAllByProps({testID: 'saved-detail-runtime-error'});
    if (message) expect(JSON.stringify(errors[0].props.children)).toContain(message);
    else expect(errors).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).not.toContain('현재 위치를 확인하고 있어요');
    act(() => view.unmount());
});


test('native preparation delegates settings to the shared modal and keeps consent and one start action', async () => {
    const f = setup(), open = jest.fn();
    mockIssue.mockResolvedValue(f.snapshot);
    mockTrial.mockReturnValue({running: false, pending: false, snapshot: {status: 'IDLE', guidanceNoticeMode: 'OFF'},
        sync: {}, canPrepare: true, eligible: true, consented: false, prepare: jest.fn()});
    let view!: ReactTestRenderer;
    await act(async () => {view = TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} autoPrepareRoute onOpenSettings={open}/>);});
    expect(view.root.findAllByProps({testID: 'saved-guidance-notice-expand'})).toHaveLength(0);
    expect(JSON.stringify(view.toJSON()).match(/"testID":"saved-detail-consent"/g)).toHaveLength(1);
    expect(JSON.stringify(view.toJSON()).match(/"testID":"saved-detail-prepare"/g)).toHaveLength(1);
    expect(JSON.stringify(view.toJSON())).not.toContain('도보 경로 준비 완료');
    expect(JSON.stringify(view.toJSON())).not.toContain('5분 안에 시작');
    act(() => view.root.findByProps({testID: 'saved-detail-settings'}).props.onPress());
    expect(open).toHaveBeenCalledTimes(1);
    expect(mockNotice).not.toHaveBeenCalled();
    expect(mockPermission).not.toHaveBeenCalled();
    act(() => view.unmount());
});


test('an expired preparation offers a fresh server connection instead of a dead-end technical message', async () => {
    const f = setup();
    mockIssue.mockResolvedValue(f.snapshot);
    mockTrial.mockReturnValue({running: false, pending: false, snapshot: {status: 'IDLE'}, sync: {}, eligible: true});
    const render = () => <SavedJourneyTrialControls input={f.input} savedRoute={f.route} authenticatedSchedule={schedule}
        autoPrepareRoute onOpenSettings={jest.fn()}/>;
    let view!: ReactTestRenderer;
    await act(async () => {view = TestRenderer.create(render());});
    const clock = jest.spyOn(Date, 'now').mockReturnValue(f.snapshot.expiresAtMs + 1);
    try {
        await act(async () => view.update(render()));
        expect(JSON.stringify(view.toJSON())).toContain('경로를 다시 확인해야 해요');
        expect(JSON.stringify(view.toJSON())).not.toContain('서버 도보 경로');
        expect(view.root.findAllByProps({testID: 'saved-detail-prepare'})).toHaveLength(0);
        const fresh = {...f.snapshot, issuedAtMs: Date.now(), expiresAtMs: Date.now() + 300000};
        mockIssue.mockResolvedValue(fresh);
        await act(async () => view.root.findByProps({testID: 'saved-detail-reconnect-walking'}).props.onPress());
        expect(mockIssue).toHaveBeenCalledTimes(2);
        expect(JSON.stringify(view.toJSON())).not.toContain('경로를 다시 확인해야 해요');
    } finally {clock.mockRestore(); act(() => view.unmount());}
});


test.each([false, true])('direct product start consumes only a live explicit intent (cancelled=%s)', async cancelled => {
    const f = setup(), start = jest.fn().mockResolvedValue(undefined), controller = new AbortController();
    if (cancelled) controller.abort();
    const request = {scope: 'saved', signal: controller.signal, claimed: false};
    mockIssue.mockResolvedValue(f.snapshot);
    mockTrial.mockReturnValue({running: false, pending: false, snapshot: {status: 'IDLE', enabled: true}, sync: {},
        assessment: {}, eligible: true, consented: false, canStartSelectedRoute: true, startFromDeparture: start});
    let view!: ReactTestRenderer;
    await act(async () => {view = TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} autoPrepareRoute onRequestStart={jest.fn()} departureRequest={request}/>);});
    expect(start).toHaveBeenCalledTimes(cancelled ? 0 : 1);
    if (!cancelled) expect(start).toHaveBeenCalledWith(controller.signal);
    expect(view.root.findAllByProps({testID: 'saved-detail-consent'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID: 'saved-detail-prepare'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID: 'saved-detail-settings'})).toHaveLength(0);
    act(() => view.unmount());
});

test('a departure tap renews an expired walking snapshot on the same saved route', async () => {
    const f = setup(), start = jest.fn();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(f.snapshot.issuedAtMs);
    const renewed = { ...f.snapshot, issuedAtMs: f.snapshot.expiresAtMs, expiresAtMs: f.snapshot.expiresAtMs + 300000 };
    mockIssue.mockResolvedValueOnce(f.snapshot).mockResolvedValueOnce(renewed);
    mockTrial.mockReturnValue({running: false, pending: false, snapshot: {status: 'IDLE', enabled: true}, sync: {},
        assessment: {}, eligible: true, canStartSelectedRoute: true, startFromDeparture: start});
    const request = {scope: 'saved', signal: new AbortController().signal, claimed: false};
    const element = (begin: boolean) => <SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} autoPrepareRoute departureRequest={begin ? request : undefined}/>;
    let view!: ReactTestRenderer;
    try {
        await act(async () => { view = TestRenderer.create(element(false)); });
        expect(mockIssue).toHaveBeenCalledTimes(1);
        clock.mockReturnValue(f.snapshot.expiresAtMs);
        await act(async () => { view.update(element(true)); });
        expect(mockIssue).toHaveBeenCalledTimes(2);
        expect(start).toHaveBeenCalledTimes(1);
    } finally { act(() => view.unmount()); clock.mockRestore(); }
});

test('a direct-entry mount without intent waits for a tap and does not show another consent panel', async () => {
    const f = setup(), start = jest.fn(), requestStart = jest.fn();
    mockIssue.mockResolvedValue(f.snapshot);
    mockTrial.mockReturnValue({running: false, pending: false, snapshot: {status: 'IDLE', enabled: true}, sync: {},
        assessment: {}, eligible: true, canStartSelectedRoute: true, startFromDeparture: start});
    let view!: ReactTestRenderer;
    await act(async () => {view = TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} autoPrepareRoute onRequestStart={requestStart}/>);});
    expect(start).not.toHaveBeenCalled();
    expect(requestStart).not.toHaveBeenCalled();
    expect(view.root.findAllByProps({testID: 'saved-detail-consent'})).toHaveLength(0);
    act(() => view.root.findByProps({testID: 'saved-detail-start-direct'}).props.onPress());
    expect(requestStart).toHaveBeenCalledTimes(1);
    act(() => view.unmount());
});

test.each(['server', 'native geometry'])('a direct start rejected by %s offers another route', async rejection => {
    const f = setup(), start = jest.fn(), replan = jest.fn();
    const request = {scope: 'saved', signal: new AbortController().signal, claimed: false};
    mockIssue.mockResolvedValue(f.snapshot);
    mockTrial.mockReturnValue({running: false, pending: false, snapshot: {status: 'IDLE', enabled: true}, sync: {},
        errorCode: rejection === 'server' ? 'AUTOMATIC_SERVER_REJECTED' : null,
        assessmentRejected: rejection === 'native geometry', canStartSelectedRoute: rejection === 'server', startFromDeparture: start});
    let view!: ReactTestRenderer;
    await act(async () => {view = TestRenderer.create(<SavedJourneyTrialControls input={f.input} savedRoute={f.route}
        authenticatedSchedule={schedule} autoPrepareRoute onRequestStart={jest.fn()} onReplan={replan}
        departureRequest={request}/>);});
    expect(start).not.toHaveBeenCalled();
    expect(view.root.findAllByProps({testID: 'saved-detail-starting'})).toHaveLength(0);
    expect(view.root.findAllByProps({testID: 'saved-detail-retry-departure'})).toHaveLength(0);
    expect(JSON.stringify(view.toJSON())).toContain('이 경로로 안내할 수 없어요.');
    act(() => view.root.findByProps({testID: 'saved-detail-replan'}).props.onPress());
    expect(replan).toHaveBeenCalledTimes(1);
    expect(start).not.toHaveBeenCalled();
    act(() => view.unmount());
});
