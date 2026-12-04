# Parser field evidence verification

Backend validation ran in `/tmp/nolate-location-classification-20261204`, using only the parsing changes copied from the working tree onto its existing isolated HEAD. Other departure/alarm changes were not mixed in. No deployment, account write or real event creation occurred.

- Backend: 140 unit/dynamic tests plus 4 reliability/telemetry tests passed (144 total).
- New expected-result corpus: 37 hand-authored sentences. Source excerpts, field review scope, missing-place behavior and UTC values checked.
- Fixed reliability corpus: 66 samples; exact date/time/place 66/66, HIGH accepted 42, unsafe HIGH 0, invented place 0, invented clock 0. The unchanged 90% Wilson-lower-bound gate passed (overall lower 94.5%, HIGH precision lower 91.6%). These are fixture results, not a field accuracy estimate.
- Frontend: quickScheduleDraft, quickScheduleModalFlow and quickScheduleLiveSpeech, 104 tests passed. Full `npm run typecheck` passed on final rerun. An earlier run encountered a concurrent calendar type error which no longer reproduced; no calendar code was changed by this task.
- No live AI key was available in the environment. Provider schema/HTTP handling used a local HTTP stub; semantic rejection/acceptance used deterministic AI doubles. No actual microphone input or native simulator pass is claimed for this change.

Reproduction (backend isolated worktree):

```sh
JAVA_HOME=/Users/mac/.sdkman/candidates/java/21.0.2-open ./gradlew test --tests '*ScheduleLocationClassificationTest' --tests '*ScheduleTextParserServiceTest' --tests '*ScheduleHybridParserServiceTest' --tests '*GroqScheduleAiParserTest' --tests '*ScheduleParseFieldEvidenceTest' quickScheduleReliabilityTest
```

Reproduction (frontend):

```sh
npm test -- --runInBand --no-watchman __tests__/quickScheduleDraft.test.ts __tests__/quickScheduleModalFlow.test.tsx __tests__/quickScheduleLiveSpeech.test.tsx
npm run typecheck
```
