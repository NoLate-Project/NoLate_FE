# Expanded banner placements — designer review and final QA

DESIGN.md read at: 2026-12-07T18:05:48.484282+09:00
Scope: native `/schedule` search results, `/notifications`, `/share/inbox`, `/profile`.
Round: 1. Voice: existing concise Korean.

## Designer review

- Preserve the existing screen hierarchy, icons, theme, search results, notification pagination and share/profile actions. One banner follows content; no ad inserted between actionable rows or above error recovery.
- Shared banner uses existing 32pt section separation, 14/20 label, neutral theme border and text; no new radius, assets, accent colors or animation.
- All four routes gate on visible route. Share/profile exclude modals, loading and errors; notification excludes failed read and mark-all operation. Search footer exists only in populated results. Keyboard visibility suppresses all placements.
- [WARN] `ScheduleBannerAd.tsx:65` native SDK creative/accessibility and contrast not measured. Capture real test inventory in light/dark and VoiceOver before release.
- [WARN] `app/notifications.tsx:685`, `app/profile.tsx:775`, `CalendarSearchResults.tsx:395`, `ShareInboxLibraryView.tsx` footer: inspect long/empty lists, pagination, large text, keyboard opening/closing and safe areas on actual routes. Source uses scroll content, not a fixed overlay; native verification is still pending.

## Final QA rubric

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | Brand consistency | PASS | Shared ScheduleBannerAd retains existing theme tokens/spacing. |
| 2 | Typography hierarchy | PASS | Existing secondary 광고 label; route titles/rows unchanged. Native HTML heading rules inapplicable. |
| 3 | Voice register | PASS | No added sentences or promotional claims. |
| 4 | Image / figure | PASS | No app-owned image added; SDK creative externally supplied. |
| 5 | Cross-locale parity | PASS | Existing Korean UI only; no locale fork. |
| 6 | Accessibility | FAIL | ScheduleBannerAd SDK Banner: actual creative and focus order not exercised. Perform native test inventory + VoiceOver captures on the four routes. |
| 7 | Performance | PASS | Existing lazy SDK/policy reuse; one scroll footer per screen; no ad-refresh loop added. |
| 8 | Links | PASS | No navigation destination or product hyperlink changed. |

Verdict: REVISION — native QA pending. Automated checks do not imply release approval.
Validation: 23 existing/focused tests passed, plus added keyboard suppression test (banner suite rerun); TypeScript passed. Local API at localhost:5522 unavailable; no authenticated new native captures. Other concurrent workspace modifications preserved.
