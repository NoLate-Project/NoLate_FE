# Final QA — round 1

DESIGN.md read at: 2026-12-07T17:58:11.145749+09:00
Artifacts: ScheduleBannerAd.tsx; ScheduleIndexScreenContent.tsx
Prior review: designer-review-round-1.md
Voice: existing concise Korean labels.

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | Brand consistency | PASS | Banner :49–54 reuses calendar background/border and 16pt spacing. |
| 2 | Typography hierarchy | PASS | Banner :55,65 preserves secondary 광고 label; native calendar hierarchy unchanged. HTML headings not applicable. |
| 3 | Voice register | PASS | Existing factual 광고 noun only; no promotional copy. |
| 4 | Image / figure | PASS | No app-owned images added; SDK supplies creative. |
| 5 | Cross-locale parity | PASS | Existing Korean-only surface, no additional locale changes. |
| 6 | Accessibility | FAIL | Banner :58 `<Banner unitId={unitId} ... />` live creative and actual calendar geometry not verified; test authenticated light/dark/VoiceOver on native device. |
| 7 | Performance | PASS | Banner :29–43 keeps lazy SDK and policy refresh; no new effects, ad retries or assets. |
| 8 | Links | PASS | No product hyperlinks or navigation destinations changed. |

Verdict: REVISION — live native QA pending, not release approval.
Automated verification: 9 tests passed; TypeScript passed.
Local API localhost:5522 was unavailable. Existing calendar simulator capture is baseline only, not evidence of changed ad rendering.
