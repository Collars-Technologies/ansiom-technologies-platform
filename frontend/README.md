# Website

Next.js 16, React 19, Tailwind CSS 4 and next-intl. To run it, see the [main README](../README.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server that updates as you edit |
| `npm run build` | Production build. The API must be running |
| `npm run check` | Everything: lint, types, unit tests, build and all browser tests (about an hour) |
| `npm run test:e2e` | Browser tests of the website on phone and desktop sizes. Needs the API, a finished build and Chrome |
| `npm run test:admin` | Browser tests of the admin panel. They start their own empty server in Docker and remove it afterwards, so your data is never touched. Port 3010 must be free or show the latest build |
| `npm run test:full` | The whole system on a throwaway copy in Docker, with restarts and outages. About 12 minutes |
| `npm run test:browsers` | Firefox, Safari engine, imitated phones, admin panel, 16 screen widths, links and search engine checks, on the same kind of copy. About 25 minutes. Needs `npx playwright install firefox webkit` once |

## Where things are

| Path | Contents |
|---|---|
| `messages/` | All fixed texts in English and Hindi. A test fails if one language misses a text |
| `src/app/[locale]/` | Pages |
| `src/app/admin/`, `src/admin/` | Admin panel: addresses and code. It shares only the colours, fonts and 3D loader with the website |
| `src/app/globals.css` | Colours, type sizes, shapes and animations |
| `src/components/` | `ui/` basic parts, `layout/` header, footer and phone bar, `machines/`, `motion/`, `sections/`, `forms/`, `seo/` |
| `src/lib/api.ts` | Every read from the API |
| `src/lib/seo.ts`, `json-ld.ts` | Titles, canonical addresses, language links and structured data |

## How it works

- **Pages are static.** They refresh every hour, and at once when the API reports an edit to `/api/revalidate`. If the API is down, visitors keep getting the last good page.
- **English has no prefix, Hindi is under `/hi`.** Visitors are never switched automatically.
- **Unknown addresses** are looked up in the API's redirect list. If nothing matches, the visitor gets a real 404.
- **Texts for landing pages, city pages, articles and FAQs** come from the API. Texts of fixed pages such as Services are in `messages/`.
- **Text without a Hindi version** appears in English under `/hi`, with a note. Google is then sent to the English page.
- **Animations** are CSS wherever possible. GSAP loads only for the story on wide screens, Motion only in the catalogue, Lenis only with a mouse. Visitors who ask their device for less motion get none of them.
- **3D models:** `npm run models` draws the three illustrative machines. Then start the website and run `npm run models:posters` for their still pictures. `src/lib/models.ts` says which machine shows which drawing.
- **A real `.glb` replaces the drawing** as soon as a machine has one in the admin data. Units are metres with Y up, at most 5 MB. Meshopt compression works, Draco does not. Top-level objects become the parts of the exploded view.
- **The public website needs `LEGAL_NAME`.** The build stops without it.
- **Google is blocked** unless `SITE_INDEXABLE=true`. Set that only on the real website, before building.
- **Statistics** load only if `NEXT_PUBLIC_GA_ID` is set and the visitor agrees. Names, phone numbers and messages are never sent.

## Admin panel

- **Roles:** `src/admin/menu.ts` says who sees which page. The API enforces the same rules by itself.
- **Signing in:** the access token stays in memory only. A cookie that scripts cannot read renews it, so a reload keeps people signed in for 7 days.
- **Forms:** most lists and forms are drawn from `src/admin/resources.tsx`. To add a field, add one line there.
- **Files** go through the API, which checks them and stores photos in three sizes. A replaced photo gets a new address, so nobody sees an old copy.
- **A saved change** appears on the website within about a second, if `REVALIDATE_SECRET` is the same in both settings files.
