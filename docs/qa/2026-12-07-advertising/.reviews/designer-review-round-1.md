# Designer review — round 1

Date: 2026-12-07 (Asia/Seoul)
Artifacts: src/modules/advertising/ScheduleBannerAd.tsx; src/modules/schedule/components/detail/PlainScheduleDetailView.tsx; src/routeSupport/schedule/ScheduleDetailBackground.tsx
DESIGN.md: ../DESIGN.md, reread during this review
Viewport: mobile

## Findings

- WARN — native render not verified: ScheduleBannerAd.tsx:43–48. No authenticated route capture: localhost:5522 did not respond. The existing dedicated simulator was on an alarm screen; it was not changed. Validate actual SDK inventory, scrolling, VoiceOver, light/dark and a small phone before release.
- FYI — typography: ScheduleBannerAd.tsx:55 uses system 14/20 for the secondary `광고` label; it does not compete with the title/departure time.
- FYI — color and radius: ScheduleBannerAd.tsx:44–55 reuses border/textSecondary; no new accent, glass, radius or decorative effects.
- FYI — spacing/occlusion: PlainScheduleDetailView.tsx footer follows all schedule information; ScheduleBannerAd.tsx:54 separates it by 32pt and is not an absolute overlay. No added app-owned interactive controls.
- FYI — source color contrast is 5.07:1 light (#6e6e73/#fff), 6.44:1 dark (#8e8e93/#000), calculated using WCAG luminance. These are nominal token ratios, not rendered-pixel measurements or claims about SDK creatives.
- FYI — states: disabled/unverified/PREMIUM/background/no-fill have no banner; the native SDK owns its ad controls. The standard 320x50 inventory only mounts if measured width is at least 320. Screens narrower than 360 omit the placement.

## Verdict

Source review: no identified blocking layout defect. Native visual acceptance remains unresolved; not a release sign-off.
