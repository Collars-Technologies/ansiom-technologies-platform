# Changelog

## Edits reach both languages at once (2026-12-27)

### Changed
- The website keeps its pages in its own store in R2. One small file tells which pages are old, for every language and place at once.
- An edit in a machine makes only those guides and articles old that show this machine, not all of them.

### Fixed
- B-54 in the [bug list](docs/qa/02-bug-report.md): English pages stayed old after many edits on one day.

## Stable editing and refreshing on Cloudflare (2026-12-27)

### Added
- New editor for machines, guides and articles: "Save changes" always visible, an honest status, "View live website", and "More actions".
- "Change web address" as an action of its own. It leaves a permanent redirect.
- [How the website runs on Cloudflare](docs/deployment/cloudflare-website.md).
- Tests of the whole system now run on the Cloudflare version of the website.

### Changed
- An edit clears only the pages that show it.
- An ordinary save can no longer change the address of anything that was ever public.

### Fixed
- B-38 to B-53 in the [bug list](docs/qa/02-bug-report.md).

## Tested with the real Neon and R2 (2026-12-26)

### Fixed
- B-35 to B-37 in the [bug list](docs/qa/02-bug-report.md): slow file library, cut-off photos, and a health check that kept the database awake.

### Added
- [Report](docs/deployment/cloud-migration-report.md) of the move of a cleaned copy to Neon and R2. Nothing is online yet.

## Ready for the code storage (2026-12-25)

### Added
- `netlify.toml` for the website and `render.yaml` for the API. Nothing is online yet.

## Port 3010 and automatic start (2026-12-25)

### Added
- `scripts/start-ansiom.ps1` starts everything. `scripts/autostart.ps1` does so after every sign-in to Windows.
- "Delete for ever" for archived machines, for the main administrator only. It refuses while a guide or city page lists the machine.

### Changed
- The local website runs on port 3010 instead of 3000: settings, sign-in, page refresh, tests and documents.

### Fixed
- B-31 to B-34 in the [bug list](docs/qa/02-bug-report.md).

## Own photos, email and hosting preparation (2026-12-25)

### Added
- The project stores its own photos, PDFs and 3D files, in a folder or in S3 storage such as Cloudflare R2. A command moves, checks and cleans up all files.
- Photos can be uploaded, replaced, made the main photo and searched in the admin panel.
- Emails through Resend or a mail server. Every enquiry shows its emails, with "Send again".
- 14 photos from the client's product book. Computer-made pictures carry a label.
- Guides for going online in `docs/deployment/`, and the build settings for AWS Amplify.
- With a public address the API refuses to start with unsafe settings.

### Changed
- All 48 files of the old website are now in the project. Nothing loads from there any more.
- Machine cards show the whole machine in one common size.

### Removed
- Cloudinary.

### Fixed
- See B-17 and B-20 to B-29 in the [bug list](docs/qa/02-bug-report.md).

### Known limits
- Not online yet. Real accounts, delivery and speed are untested. 3 machines have no photo.

## Quality check (2026-12-24)

Full reports are in `docs/qa/`, starting with [the summary](docs/qa/08-final-summary.md).

### Added
- Tests through the whole system on a throwaway copy (`npm run test:full`), and in Firefox, the Safari engine, imitated phones and 16 screen widths (`npm run test:browsers`). They cannot reach other computers.
- The website rebuilds its pages right after an edit, so visitors never meet a cleared page while the API sleeps.
- The quote form wakes the API early and says when sending takes longer.
- Settings for hosting behind Cloudflare: `CLIENT_IP_HEADER`, and a health check that follows `PORT`.

### Fixed
- Blog articles could not be saved in the admin panel.
- Old machine addresses answered 404 for up to an hour after a change.
- After two quick edits, visitors could keep the older page.
- Early typing in the machine search was ignored, lists stopped at 100 entries, and three admin pages were too wide on small screens.
- The numbers on the 3D model lay on top of each other for a moment.
- The API starts about three times faster on small servers.

### Known limits
- Not ready for the live server yet. See `docs/qa/07-deployment-readiness.md`.

## Phase 6: Admin panel (2026-12-20)

### Added
- Admin panel at `/admin` with roles, dashboard, enquiries (search, filters, notes, assignment, bulk actions, trash, CSV and Excel), machines with specs, files and 3D points, and all other content, settings, users and activity list.
- Uploads straight from the browser to Cloudinary, checked again by the API.

### Changed from the plan
- Photos are added after a new machine has been saved once, because files belong to a saved machine.

### Known limits
- Real uploads were never tested, because the Cloudinary key lacks the permission to upload.

## Phase 5: 3D viewer (2026-12-19)

### Added
- 3D viewer with turning, zoom, points with explanations, parts that move apart, light settings, view in the room on phones, and a picture for weak devices.
- Three drawn models, each under 0.5 MB and marked as illustrations. A real `.glb` can be uploaded in the admin panel.

### Known limits
- The view in the room was not tested on real phones.

## Phase 4: Pages and animations (2026-12-19)

### Added
- Home page, catalogue with filters and search, machine pages, industries, services, about, blog, contact, city and buying guide pages, legal pages. All animations have a calm version for people who prefer less motion.

### Known limits
- Machine and article texts are in English only. Hindi pages say so.
- Legal texts wait for the registered company name.

## Phase 3: Website foundation (2026-12-18)

### Added
- Next.js 16 website in English and Hindi, with the colours, fonts, buttons and form fields shown at `/style-guide`.
- Header with machine menu, phone menu, language switch, footer, and a phone bar with Call, WhatsApp and Quote.
- Quote form with required phone, clear errors, WhatsApp as a fallback and a success animation.
- Titles, canonical addresses, language links, structured data, sitemap, robots file and sharing image.
- Redirects from old addresses, and real 404 pages.
- Google Analytics 4, switched off until there is an ID, and only for visitors who agree.
- A short home page and `/quote`. Other planned pages show a "being built" note that is hidden from Google.

### Fixed
- API: telling the website about an edit failed, because Java offered an HTTP/2 upgrade that the website refused. Edits now appear within a second.

### Changed from the plan
- No `/quote/thank-you` page. The form shows the result in place.
- Next.js "Cache Components" is off, so that missing pages answer 404 and not 200.

### Checked
- Build, types and lint are clean. 27 unit tests, 34 browser tests (phone and desktop, with accessibility checks) and 80 API tests pass.
- A real enquiry went from the Hindi form to the admin list and was then deleted.
- Mobile Lighthouse over two runs of home, quote and Hindi home: performance 92 to 100, accessibility 100, best practices 100, largest paint 0.9 to 1.1 s. SEO is 100 in public mode and 69 in test mode, where Google is blocked on purpose.

### Known limits
- Blocking time varied from 90 to 360 ms between runs. The goal for Lighthouse is under 200 ms.
- Hindi pages load 188 KB of fonts, above the 100 KB budget.
- Analytics was not tested against a real account.

## Phase 2: Backend (2026-12-18)

### Added
- Spring Boot 4.2 API with PostgreSQL 18 and four Flyway migrations, loaded with 28 machines from the live site (26 published).
- Public endpoints for machines, divisions, categories, industries, pages, blog, FAQs, testimonials, banners, settings, redirects, sitemap, enquiries and newsletter.
- Admin endpoints with three roles, draft and publish, version checks and an audit log.
- Enquiries with required phone, spam trap, rate limits, double-tap protection, English and Hindi customer emails, notes, bulk actions, trash, CSV and Excel export, and a dashboard.
- Sign-in with short-lived tokens, rotating refresh tokens, account lock, password reset and staff invites.
- `docker-compose.yml` with the database, API and a local mail catcher.

### Changed from the plan
- Doubtful specs are stored but hidden from visitors.
- An address change on a published page adds a redirect automatically.
- The wood division opens as a page but stays out of the sitemap until it has a machine.
- The "Automation" entry is only a redirect, because it belongs to no division.

### Checked
- 79 tests pass on a real PostgreSQL 18. Compiler warnings and code format are checked in the same build.
- The Docker stack was started and an enquiry followed from form to email, admin list and deletion.

### Not checked
- Uploads to Cloudinary, the Turnstile captcha and a real email provider need your accounts.
- Lighthouse does not apply until there are web pages.

## Phase 1: Audit and plan (2026-12-18)

### Added
- Project folders, README, content to-do list and the saved brief (`CLAUDE.md`).
- Audit of the live site with a mobile Lighthouse baseline: performance 53, accessibility 90, best practices 100, SEO 92.
- All 29 live catalogue entries extracted to `docs/seed/live-catalogue.json`.
- Sitemap with redirects, database schema, API list, folder structure and design system.

### Not done
- No application code, so there is no build, lint or test run for this phase.
