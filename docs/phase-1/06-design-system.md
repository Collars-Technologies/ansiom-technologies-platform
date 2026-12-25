# 06 · Design system

Same theme as today: light background, blue-to-gold headlines, rounded cards. Two things change: colours that are too faint to read get fixed, and the dark photo panels become light.

## Signature idea: the toolpath

One thin gold line runs through the site like a CNC toolpath. It draws itself as you scroll, links the steps of the machine story, underlines the active filter and finishes as the tick on the enquiry success screen. It is the one decorative idea, used consistently, and needs only SVG. The corner registration marks on today's hero stay as its companion.

## Colours

| Token | Hex | Use | Contrast on white |
|---|---|---|---|
| `ink` | `#070E1D` | Headings | 19.3 |
| `text` | `#394556` | Body text | 9.7 |
| `text-soft` | `#475569` | Captions | 7.6 |
| `blue-700` | `#0B5CAD` | Links, main buttons with white text | 6.7 |
| `blue-800` | `#094A8C` | Hover, pressed | 8.9 |
| `blue-500` | `#0F82E6` | Current brand blue: graphics and large shapes only | 3.9 |
| `gold-500` | `#FAB505` | Current brand gold: fills, toolpath, dark text on top | 1.8 |
| `gold-700` | `#8A5A00` | Gold text | 5.9 |
| `surface` | `#F5F8FC` | Alternate sections, photo panels | background |
| `control` | `#76849A` | Form field borders | 3.8 |
| `whatsapp` | `#0B7A43` | WhatsApp buttons with white text | 5.4 |
| `danger` | `#B42318` | Errors | 6.6 |

**Why change the blue button?** White on today's blue measures 3.9; the accessibility minimum is 4.5.

**Headline gradient:** `#0B5CAD` to `#B87A00`. It stays at 3.4 or better along its whole length; large text needs 3. Today's gold end measures 1.8, so the last letters fade into the page.

Light theme only. The 3D viewer may use a dark stage as a lighting preset.

## Type

| Role | Font | Size, phone to desktop |
|---|---|---|
| Hero | Space Grotesk 700 | 40 to 88 px |
| H1 | Space Grotesk 700 | 34 to 60 px |
| H2 | Space Grotesk 700 | 28 to 46 px |
| H3 | Space Grotesk 600 | 20 to 24 px |
| Body | Inter 400 | 16 to 18 px, line height 1.65 |
| Label | Inter 600 | 13 px |
| Spec numbers | Inter 600, tabular figures | 15 to 18 px |

Hindi uses Noto Sans Devanagari for both roles, because neither current font has Devanagari letters. Hindi headings get a taller line height (1.35) so vowel marks are not clipped. Fonts are self-hosted, and the Hindi font loads only on Hindi pages.

## Spacing and shape

- 4 px base: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Sections: 64 px top and bottom on phones, 112 px on desktop. Content width 1240 px; reading width 68 characters.
- Corners: 10 px inputs, 16 px small cards, 24 px cards, full for buttons and chips.
- One soft shadow, for raised cards only. No stacked glows or blurred glass, which are slow on budget phones.
- Breakpoints: 640, 768, 1024, 1280. Designed at 360 px first.

## Components

| Group | Parts |
|---|---|
| Basics | Button, IconButton, Chip, Badge, Input, PhoneInput, Select, Textarea, Checkbox, Accordion, Tabs, Dialog, Toast, Skeleton, Pagination, Breadcrumbs |
| Layout | Header with mega-menu, MobileMenu, StickyActionBar, Footer, LanguageSwitch |
| Machines | MachineCard, FilterChips, SpecTable, SpecHighlights, MediaGallery, CompareRow, MachineViewer |
| Selling | EnquiryForm, WhatsAppButton, CallButton, QuoteBanner, TestimonialCard, TrustStrip |
| Content | ArticleCard, TableOfContents, FaqList, IndustryCard, CityFacts |
| Motion | Reveal, ToolpathLine, Counter, Marquee, MagneticButton, TiltCard, PinnedStory, PageTransition |

**Enquiry form:** phone is the only contact detail required, with +91 prefilled. Order: name, phone, machine (prefilled on machine pages), city, then optional material, email and message. Errors appear beside the field. On failure, what was typed is kept and WhatsApp is offered with the same message.

**Sticky phone bar:** Call, WhatsApp, Quote. Each target is at least 48 px high. It hides while the keyboard is open and never covers the form's send button.

## Motion

| Use | Time | Easing |
|---|---|---|
| Press, hover | 150 ms | ease-out |
| Cards, chips, menus | 250 ms | `cubic-bezier(.22,1,.36,1)` |
| Section reveals | 500 ms, 60 ms stagger, 16 px travel | same |
| Counters | 1200 ms, once | ease-out |

1. Animate only `transform` and `opacity`; SVG line drawing is the one exception.
2. **The hero headline is visible in the first paint.** It animates from a readable state, never from hidden, because it decides LCP.
3. Content is visible without JavaScript.
4. Buttons work from the first moment and are never delayed by an animation.
5. At most one pinned section per page. On phones it becomes a simple vertical sequence.
6. Magnetic buttons, tilt and Lenis run only with a mouse. Phones keep native scrolling.
7. With reduced motion on: no parallax, pinning, marquee, auto-rotate or tilt; counters show the final number.
8. Anything that moves for more than 5 seconds has a pause control.

**Who does what:** GSAP handles the scroll story and toolpath; Motion handles component states and page transitions; CSS handles hover. No element is animated by two of them.

## 3D

- The image shows first. 3D loads after the page is idle on capable desktops, and only on tap on phones.
- The image stays when WebGL is missing, data saver is on, or the device has under 4 GB of memory, where the browser reports it.
- Triangle budget: 80,000 for hero, 150,000 for the viewer. Rendering pauses off screen.
- AR uses Google's `model-viewer`, which covers Android and iPhone.
- The "Illustrative model" label is part of the component. It goes only when a real model is uploaded.

## Budgets per page

| Item | Limit on first load |
|---|---|
| JavaScript | 180 KB compressed |
| Hero image | 120 KB |
| Fonts | 100 KB |
| Total | 1.5 MB |
| 3D code | 0 KB until requested or idle |

## Voice

Plain and specific: numbers before adjectives, short sentences, no "world-class" or "cutting-edge". Buttons say what happens: "Get a quote", "Call now", "Chat on WhatsApp".
