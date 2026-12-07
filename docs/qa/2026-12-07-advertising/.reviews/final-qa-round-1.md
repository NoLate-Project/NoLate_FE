# Final QA — round 1

Date: 2026-12-07 (Asia/Seoul)
DESIGN.md read at: 2026-12-07, final review tool step; exact wall-clock timestamp not captured.
Artifacts: ScheduleBannerAd.tsx, useScheduleSaveAdvertising.ts, routeDetailInterstitial.ts, schedule screen integrations.
Voice: existing concise Korean labels.

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | Brand consistency | PASS | ScheduleBannerAd.tsx:44,54 uses incumbent neutral tokens and 8pt-based spacing; no replacement of calendar/map structure. |
| 2 | Typography hierarchy | PASS | ScheduleBannerAd.tsx:45,55 adds only secondary 14pt `광고`; native screen headings unchanged (HTML heading rules do not apply). |
| 3 | Voice register | PASS | ScheduleBannerAd.tsx:45 uses the factual noun `광고`, with no invented benefit/CTA. |
| 4 | Image / figure | PASS | No app-owned imagery added; SDK supplies ad creative. Its live rendering is not verified. |
| 5 | Cross-locale parity | PASS | Existing Korean-only surface, no new parallel locale or untranslated functional action. |
| 6 | Accessibility | FAIL | ScheduleBannerAd.tsx:48 `<Banner ... />` native ad controls have not been exercised with VoiceOver. Source label contrasts are 5.07:1/6.44:1, but real creative accessibility and actual-screen geometry remain unverified. Capture and inspect actual test inventory in light/dark on a connected authenticated simulator. |
| 7 | Performance | PASS | ScheduleBannerAd.tsx:25–38 imports only after authorization and uses policy polling, not a manual ad reload loop; no-fill removes the slot. Completion hook never awaits loading at save time. |
| 8 | Links | PASS | No custom links added to product UI; existing route actions retained. SDK ad click-through behavior requires live testing. |

Verdict: REVISION / native QA pending. Automated checks are separate from visual acceptance.

63 focused FE tests passed (seven suites). TypeScript and iOS release-configuration checks passed.
No production configuration, server flags, credentials or AdMob inventory was changed.
