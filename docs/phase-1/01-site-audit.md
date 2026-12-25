# 01 · Audit of the live site

Read on 18 December 2026 from https://ansiomtech.com: the rendered homepage plus the data in the site's JavaScript bundle. The extracted catalogue is saved unchanged in [`docs/seed/live-catalogue.json`](../seed/live-catalogue.json) and will become the seed data.

Nothing was submitted through the live form.

## 1. What exists

- React single-page app on Netlify. Enquiries go to Netlify Forms.
- 29 catalogue entries: **26 available** (25 stone, 1 laser) and 3 "coming soon" (7-axis robotic arm, wood machines, automation).
- 12 route patterns, 6 blog posts, 6 city pages, one 19-page laser PDF.
- Languages: English, Hindi and **Arabic**. Your brief asks for English and Hindi only (question 9).

## 2. Speed and SEO baseline

Lighthouse, mobile, homepage, one run:

| Measure | Live site | Our target |
|---|---|---|
| Performance | 53 | 90+ |
| Accessibility | 90 | 95+ |
| Best practices | 100 | 100 |
| SEO | 92 | 100 |
| LCP | 6.8 s | under 2.5 s |
| CLS | 0.001 | under 0.1 |
| Total blocking time | 430 ms | under 200 ms |
| Page weight | **59 MB** | under 1.5 MB on first load |

INP needs real visitors to measure, so blocking time stands in for it until launch.

| Finding | Why it matters |
|---|---|
| Every URL returns the same empty 1.4 KB HTML shell | Content is only visible after JavaScript runs |
| Same title and description in the HTML of every URL; only city pages change them, by script | Pages compete with each other in search |
| `/robots.txt` and `/sitemap.xml` return the homepage HTML | Neither file exists |
| Wrong URLs return 200 instead of 404 | Search engines see endless duplicate pages |
| No canonical, Open Graph, hreflang or structured data found | Poor link previews on WhatsApp, no rich results |
| Language switch changes text without changing the URL | Hindi content cannot be indexed |
| Images are unresized PNG/JPG, up to 11 MB each | Main cause of the 59 MB page |

## 3. Broken features

| # | Finding | Fix |
|---|---|---|
| B1 | Quote form has no phone field; email is required instead | Phone required, email optional |
| B2 | **All five** Machine Gallery tabs show specs under the wrong labels, not only AT-SM 3015 S | Drop the hard-coded gallery, read from the catalogue |
| B3 | All but the first gallery tab open the wrong machine. "Fiber Laser" opens a stone saw; "Double Head Router" opens the wire saw | Same |
| B4 | Gallery names (AT-SM 3015 S, AT-Cubo 625 5A, AT-SM 2530 S2) do not exist in the catalogue | Remove unless you confirm them (question 7) |
| B5 | The laser division image (`TX-SERIES.webp`) is an HTML page, not an image | Replace with a laser photo |
| B6 | Hindi and Arabic machine text belongs to 7 old machines. None of the 29 current entries is translated | New Hindi translations |
| B7 | Privacy Policy and Terms link to `#about` | Write real pages |
| B8 | The Fiber Laser category has no filter chip | Chips generated from categories |

## 4. Claims that cannot go live as they are

| # | Where | Claim | Problem |
|---|---|---|---|
| C1 | About, Why Us | "ISO 9001" components and "Quality guaranteed" | No certificate seen |
| C2 | Testimonials | Rajesh Kumar (Precision Auto Parts), Suresh Patel (MetalCraft Industries), Arun Mehta (Global Engineering) | Unverified, and none is a stone workshop |
| C3 | Testimonials | "Leading manufacturers across the globe" | Elsewhere: "across India" |
| C4 | Bridge saw post | "24/7 support across 30+ countries" | Contradicts India-only service and Mon–Sat 9–6 hours |
| C5 | Homepage | "100% Quality" counter | Not a measurable fact |
| C6 | City pages | "₹6 lakh–₹20 lakh" price range | A public price. Must be confirmed or removed |
| C7 | Blog | 60% fewer downtime events, 18% CAGR, 30–45% throughput, ROI under 18 months, 23% less waste, 35% demand growth, OEE figures | No sources |
| C8 | Blog | AT-VisionInspect, AT CNC Pro Controller, 10HP JST spindle, AT-Cubo 625 4A/5A | Products not in the catalogue |
| C9 | Blog | "Minimum 22 kW for production use" on a 5-axis saw | **Argues against your own bridge saw, which is listed at 15 kW** |
| C10 | Laser | "CE-standard frame", "aviation-grade" gantry | Needs a certificate or rewording |
| C11 | Gallery | "Real photography" | Several images appear to be renders or composites |
| C12 | Homepage | 12 "trusted" industries with CO₂ lasers, LX/EX/GX, CSK, Eva and LaserJet F series | None is in the catalogue. They look like another supplier's product names |
| C13 | Stone division card | Lists "7-Axis Robotic Arm" | Catalogue marks it coming soon |
| C14 | Homepage | Wood series described as available | Catalogue marks it coming soon; a city page calls it "roadmap" |

## 5. Machine data problems

**Internal notes visible to buyers (7 machines).** All seven are in the Sculpture category: 5 & 6 Axis, 5/6/7 Axis, Double Head Statue, Single Head Carving and Lathe, Triple Head, 4 Axis, 5 Axis. Examples: "spelling as printed", "Double head blusture making machine", "Scupture making", "compare SEMI / lathe family", "Not a bridge saw". Each also has a "Catalogue designation" spec row. These will be rewritten, and the raw wording kept only in the seed source file.

**These 7 also have almost no real numbers.** Spindle power, controller and rotary size all say "per quotation". They are the weakest pages for SEO and need a data sheet each.

| # | Machine | Problem |
|---|---|---|
| S1 | 4-Axis **Single** Head Multipurpose | Lists 2 spindles and 2 blades: identical to the Double Head model |
| S2 | Single Head Engraving | Subtitle says "1530", smallest size listed is 2000×3000 |
| S3 | Double Head Engraving | "Run two identical jobs" versus "dual independent heads" |
| S4 | 5-Axis Bridge Saw | "5-Axis" in the name, "(5+3)" in the subtitle |
| S5 | 5-Axis Bridge Saw | "Max blade diameter 360–700 mm" is a range, not a maximum |
| S6 | Saw blades | SEMI uses 15 kW; profiling and 4-axis use 15 HP (about 11 kW) |
| S7 | Rotary size | 600×3600 on most, 600×3000 on the Tilting + Rotary model |
| S8 | Pillar lathes (4) | Dimensions all marked "typical"; 380 V appears only in the highlights |
| S9 | ATL 3015 | Wavelength given as both 1064 and ~1080 nm |
| S10 | ATL 3015 | Called 3015, 1530 and 1540 in one listing |
| S11 | ATL 3015 | "Three-year support terms as quoted" and "24-hour online service" need exact terms |
| S12 | Laser PDF, page 14 | 4000 W row prints total power as "25.5W"; it also lists 1000 W and 4000 W, which the parameter page does not offer |

## 6. Image problems

| # | Problem |
|---|---|
| I1 | Same file used for two machines: fixed and rotating saw · 4-axis double head and tilting multifunction |
| I2 | The 5-axis sculpture photo is also the homepage "5-Axis Machining Center" and the **wood** division image |
| I3 | The 5-axis blog post shows the laser maintenance infographic |
| I4 | Double Head Statue machine shows a wooden tree carving, not a machine |
| I5 | Triple Head machine shows a poster of a two-head machine |
| I6 | 4-Axis Sculpture machine shows a spec sheet, not a photo |
| I7 | Single Head Carving and Lathe shows what looks like a metal-turning lathe |
| I8 | Quad-Pillar Lathe photo does not appear to show four pillars |
| I9 | Laser PDF factory and inspection photos may belong to the original equipment maker. Confirm you may use them |

## 7. Business details

| Item | Found | Status |
|---|---|---|
| Phone | +91 8290717287 on the site and in the PDF | IndiaMART shows a different number (question 1) |
| Founded | 2024, in several places | Brief also mentions 2022 (question 2) |
| Address | 57 Dwarika Nagar, **Gali No. 11**, Basni 2nd Phase | Gali number only on About and the PDF |
| Hours | Mon–Sat 9:00–18:00, Sunday closed | Confirm |
| GSTIN / Udyam | 08PSZPS0162R1Z6 / UDYAM-RJ-22-0173049 | Public on the live site. Format is valid; registration not checked |
| Emails | contact@, info@, sales@, service@, parts@, demo@, feedback@, careers@, investors@ | Confirm which are read |
