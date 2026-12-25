# 3. Fixes

Design, texts and functions were kept. Each fix is the smallest one that removes the cause.

| Bug | Fix | Files | Test that guards it |
|---|---|---|---|
| B-01 | The reading time may be left out | `content/PostText.java` | `ContentTest.readingTimeSentByTheEditorIsIgnored`, article tests in `admin/work.spec.ts` and `full/content.spec.ts` |
| B-02 | Waits up to 150 s, wakes the server at the first tap, says after 6 s that it is still working | `lib/enquiry.ts`, `forms/enquiry-form.tsx`, `admin/client.ts`, both message files | `full/enquiry.spec.ts`: 45 seconds to wake up |
| B-03 | A moved or published page also refreshes the forwarding list | `crud/CrudService.java`, `crud/PublishService.java` | `full/content.spec.ts`: new address |
| B-04 | After an edit the website rebuilds all its pages at once, two at a time | `lib/rebuild.ts`, `api/revalidate/route.ts` | `full/outage.spec.ts`, `unit/rebuild.test.ts` |
| B-18 | The change is cleared a second time after 3 seconds, when half-drawn pages are finished. Afterwards 0 of 120 | `lib/rebuild.ts`, `api/revalidate/route.ts` | `full/quick-edits.spec.ts`, `unit/rebuild.test.ts` |
| B-05 | Early text is picked up | `machines/catalogue.tsx` | `e2e/site.spec.ts`: text typed before the scripts |
| B-06 | All pages of a list are read | `lib/api.ts` | `unit/api.test.ts` |
| B-07 | New setting `CLIENT_IP_HEADER` | `application.yml`, `.env.example` | Measured in a container, see report 5. No automatic test |
| B-08 | Classes are prepared while the image is built | `backend/Dockerfile` | Measured, see report 7. Every full-system test uses this image |
| B-09 | Health check uses `PORT` | `backend/Dockerfile` | Measured on port 10000 |
| B-10 to B-12 | Table and grids stay inside their box | `admin/ui.tsx`, `resource-page.tsx`, `machine-tabs.tsx`, `media-page.tsx` | `widths/widths.spec.ts` |
| B-13 | New label and hint | `admin/resources.tsx` | |
| B-14 | The answer is always read | `admin/client.ts` | `admin/pages.spec.ts`: sign-in page |
| B-15 | Staff changes are skipped | `crud/SiteRefresher.java` | |
| B-16 | Headers added, build checks the addresses | `next.config.ts` | `e2e/seo.spec.ts`: security headers |
| B-19 | The numbers appear once they have their place, and the model draws one picture before it scrolls into view | `viewer/scene.tsx` | `e2e/viewer.spec.ts`: numbers in their places. It fails on the old code |

Also changed: the address of Cloudinary can be set (`AppProperties.java`, `Cloudinary.java`, `application.yml`), so that tests can use a stand-in.

## Corrected tests

No test was removed and no real check was weakened. These tests were wrong:
- Enquiry test in the panel: used a filter with the same name before the enquiry was open. It now waits.
- Search for "fiber laser" expected one machine. A second one was added through the panel on 20 December.
- Menu test: skips one Tab press in Safari, see report 2.
- Room view button: expected only where the browser has the function.
- "Without storage keys" is skipped on the copy that has a stand-in storage. It still runs in `npm run test:admin`.
- Cut database connections: waits one second first, as Neon only pauses unused connections. See the limit in report 7.
- Width test: ignores bars that stay on top while scrolling. Numbers on the 3D model may touch when parts are close, because the list below the model offers the same parts. Numbers lying on each other still fail.

## New tests

- `playwright.full.config.ts`: 21 tests through the whole system, with outages.
- `playwright.browsers.config.ts`: Firefox, Safari engine, iPhone and Android imitation, Chrome, admin panel, 16 widths, search engine checks.
- `tests/offline.mjs`: cuts the test website off from all other computers.

## Added on 25 December

| Part | Main files |
|---|---|
| Own file storage: folder or S3 | `backend/.../media/` (`LocalStorage`, `S3Storage`, `MediaFiles`, `MediaTransfer`), `V7__own_media_storage.sql`, `V8__fill_photo_frames.sql`, `backend/media-seed/` |
| Email by Resend or mail server, with retries and "Send again" | `backend/.../mail/`, `EmailOutbox.java`, `frontend/src/admin/enquiry.tsx` |
| Safe settings for a public start | `ProductionCheck.java` |
| Photos: sizes, label, main photo first | `image-loader.ts`, `photo.tsx`, `machine-card.tsx`, `CatalogueQuery.java` |
| Admin panel: replace photo, search, complete lists, clear messages | `upload.ts`, `media-picker.tsx`, `media-page.tsx`, `machine-tabs.tsx`, `use-data.ts`, `record-form.tsx` |
| Machine search on slow phones | `catalogue.tsx` |
| Sharing link with own photos | `scripts/share.mjs` |
| Hosting of the website | `frontend/amplify.jsonc` |
