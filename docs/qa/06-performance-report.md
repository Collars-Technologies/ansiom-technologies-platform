# 6. Speed, accessibility and search engines

> **Update, 25 December 2026:** measured again after the photo change, see [report 14](14-final-regression-results.md). The text below describes the state of 24 December.

Lighthouse 13.9 for phones, on a finished production build on this PC, with a simulated slow phone network. Photos came from local copies.

## Result

| Page | Performance | Largest paint | Blocking time | Layout shift | Size |
|---|---|---|---|---|---|
| Home | 97 | 1.0 s | 210 ms | 0 | 346 KB |
| Quote | 100 | 0.9 s | 80 ms | 0 | 336 KB |
| All machines | 99 | 0.9 s | 130 ms | 0 | 455 KB |
| Machine page | 99 | 1.2 s | 100 ms | 0 | 405 KB |
| Article | 96 | 0.9 s | 240 ms | 0 | 360 KB |
| Hindi home | **85** | 1.0 s | 580 ms | 0 | 477 KB |

Middle value of three rounds. Accessibility 100 and best practices 100 in every round.

### How to read these numbers

The speed of this PC jumped between 506 and 1,969 points in Lighthouse's own test during the rounds. Lighthouse normally slows the processor down four times, which suits a computer of about 1,500 points or more. Here it was slowed down two times instead. With the usual factor of four, while the PC was slow, one round gave 72 to 85, only because of blocking time (610 to 1,980 ms). Largest paint and layout shift stayed equally good. So paint, shift and size are reliable, and blocking time is only a rough guide. Repeat the test on the staging address.

## Against the goals

| Goal | State |
|---|---|
| Performance 90 or more | Reached on 5 of 6 pages. The Hindi home page has 85 |
| Accessibility 95 or more | Reached: 100 |
| Best practices 95 or more | Reached: 100 |
| SEO 95 or more | Shows 69 on purpose. The only failed point is that test copies tell Google to stay away. All other SEO points pass |
| Largest paint up to 2.5 s | Reached: 0.9 to 1.9 s in all rounds |
| Layout shift up to 0.1 | Reached: 0 to 0.012 |
| Reaction to a tap up to 200 ms | Reached in the lab: 48 to 200 ms on a normal round (menu, filters, form). Up to 392 ms while the PC was slow. Real values need real visitors |

## Before and after

| | Before Phase 7 | Now |
|---|---|---|
| Home, largest paint | 3.5 s | 1.0 s |
| Hindi home, largest paint | 4.1 s | 1.0 s |

The earlier values were measured with factor four and photos from the slow old website. The change comes from a headline without a start animation, a later start of the moving material strip, and in this measurement also from local photos.

A change to the machine filter was tried and taken back, because eight runs each showed no gain.

## Accessibility

- Automatic check (axe, WCAG 2.2 AA) of the public and admin pages at phone and desktop size: no violations.
- Keyboard use of the menu, visible focus, labels, dialogs and calm animations are covered by tests.
- Not done: a check by a person with a screen reader.

## Search engines

One test reads all 88 addresses of the sitemap without scripts, as Google first does:
- Title under 60 and description under 155 characters, no doubles
- Exactly one main heading, no skipped heading level
- Canonical address, sharing data, picture texts, readable structured data
- All 175 internal links work

Not checked: Google's own rich result test, because it needs a public address.

## Ideas for later

- The Hindi home page loads two extra font files. Fewer font weights would help most.
