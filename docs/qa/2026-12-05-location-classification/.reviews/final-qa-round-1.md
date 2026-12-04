# Final QA — round 1

Date / DESIGN.md read at: 2026-12-05T00:06:00+09:00
Artifact: QuickSchedulePreviewStep.tsx / quickScheduleDraft.ts
Prior review: designer-review-round-1.md
Voice preset: existing NoLate Korean copy, short labels / -요 assistance

| # | Item | Verdict | Evidence |
|---|---|---|---|
| 1 | Brand consistency | PASS | New label uses existing theme secondary role; incumbent layout, outline icons and blue save action preserved. |
| 2 | Typography hierarchy | PASS | Native preview retains title → date/time → optional place; no HTML heading structure introduced. |
| 3 | Voice register | PASS | :355 “장소 (선택)” and :348 “선택 항목이에요. 장소 없이도 일정을 저장할 수 있어요.” explicitly describe actual behavior. |
| 4 | Image / figure | PASS | No product image added. QA images are simulator evidence only. |
| 5 | Cross-locale parity | PASS | Existing Korean-only flow; no extra locale or translations added. |
| 6 | Accessibility | FAIL | :307,401 retain existing translucent labels; full-screen light-theme label contrast and real VoiceOver remain unresolved. New place label nominal contrast passes 5.07/5.22:1. |
| 7 | Performance | PASS | No dependency, font, image, animation or network operation added to preview rendering. |
| 8 | Links | PASS | No product hyperlink introduced. |

## Failed item detail

[6] `QuickSchedulePreviewStep.tsx:307,401`: `{ color: previewLabelColor }` retains the existing low-contrast light label role. Follow-up: replace consistently with theme secondary text and verify the actual consumer route and assistive technology. This review records a pre-existing issue; it does not claim whole-screen AA or native UI automation passed.

## Verdict

REVISION for whole-screen accessibility sign-off. Functional classification and optional-place save checks pass separately (backend 103; frontend 96). Simulator fixtures confirm both place states in both themes. XCTest app.open accessibility loading stalled; that attempted UI test was not retained or counted as a pass. Real microphone and live AI-provider behavior were not exercised.
