# Designer review — round 1

DESIGN.md read at: 2026-12-07T17:58:11.145749+09:00
Artifact: src/modules/advertising/ScheduleBannerAd.tsx; src/modules/schedule/components/list/ScheduleIndexScreenContent.tsx
Viewport: native mobile

## Summary
BLOCK: 0 source defects found; WARN: 2 verification gaps. No native release sign-off.

- Typography/color/radius: ScheduleBannerAd.tsx:49–65 retains neutral theme tokens, 14/20 label and no new corner treatments.
- States: :29–45 retains consent/policy gating, background hiding, no-fill removal; calendar integration :598–604 hides during editors, calendar scope/share overlays and year view.
- Spacing/occlusion: :52 uses floating action bar clearance plus 16pt; the calendar banner is a flex-flow sibling of displayStack, not absolute overlay. Existing scroll content reserves extra bottom space; real-device usable height still requires inspection.
- [WARN] Responsive/occlusion — ScheduleIndexScreenContent.tsx:598: no authenticated live ad capture. Inspect 6-row month, expanded agenda, day timeline, large text and rotation with inventory loaded; ensure final schedule can scroll into view.
- [WARN] Accessibility/contrast — ScheduleBannerAd.tsx:58: SDK creative and VoiceOver unverified. Inspect light/dark test inventory; source neutral label tokens are unchanged.

Verdict: source review complete; live mobile verification pending.
