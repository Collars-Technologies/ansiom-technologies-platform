# The website on Cloudflare

The website runs as the Worker `ansiom-website`. It is built with Vinext, not with `next build`. The API stays on Render.

## New version

Order: first the API, then the website. The new website asks for answers that an older API does not have.

1. Back up the database if there is a new file in `backend/src/main/resources/db/migration`.
2. API: start the new version by hand at Render, and wait for `/actuator/health`.
3. Website, in the folder `frontend`, with the real addresses as environment variables: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, and later `LEGAL_NAME` and `SITE_INDEXABLE=true`. They are built in, so a wrong one needs a new build.
   - Try first: `npx vinext-cloudflare deploy --dry-run`
   - Then: `npm run deploy:vinext -- --no-promote`. This builds the website and compares the settings with those at Cloudflare. It stops with a list of differences.
   - The only difference may be `script_name: "ansiom-website"`. It means the same on both sides, but the tool always reports it. Anything else in the list: stop and look first.
   - Make it live: `npx cf deploy --prebuilt --mode production --force`. Check afterwards that `REVALIDATE_SECRET` is among the bindings (`npx cf workers versions get <id> --worker ansiom-website`).

`REVALIDATE_SECRET` is stored at Cloudflare. `cloudflare.config.ts` contains only its name.

## Going back

- Website: `npx cf workers versions list --worker ansiom-website` shows earlier versions. Any of them can be made live again at Cloudflare under Deployments.
- API: choose the earlier version at Render. Migration V9 only adds a column, so the earlier version works with it.

## How an edit reaches visitors

1. The API saves the edit and collects others for 0.3 seconds.
2. It calls `POST /api/revalidate` with the names of what changed. An edit inside one machine sends `category-…`, which covers its page, similar machines and all lists with its card, and the names of the guides and articles that show it. Only a new name, address or status sends `machine`, which also covers menus and the site map.
3. The website writes the next number behind these names in its register, one small file in R2. Every stored page carries the number from before its content was read. A page counts only while none of its names has a higher number, so old pages end at that moment, in both languages and everywhere in the world. Other pages stay stored. A page that began before the edit and is finished later is old from the start.
4. The API then opens the changed page, the home page and the catalogue in both languages, and after them every address of the site map. Pages that the edit made old are drawn again, while the API is awake itself. All others come from the store and cost the API nothing.

If R2 does not answer, pages are drawn afresh from the API. An old page is never shown instead. The code is `frontend/page-cache/store.ts`. `npm test` and `node tests/page-cache.mjs` test it.

A failed call is tried again after 1, 5 and 30 seconds, 2 and 10 minutes. After that, pages still refresh within an hour. The panel says "synced to website" only when it has seen the new version on the public page.

`REVALIDATE_URL` at Render must be `https://ansiomtech.com/api/revalidate`, with the same `REVALIDATE_SECRET` as at Cloudflare.

## Limits of the free plan

- R2: 1 million writes and 10 million reads a month. An edit writes 1 file, a drawn page 1 file for each of its parts, and a visit reads 2.
- The earlier page store (until 27 December 2026) kept its index in a Durable Object. That allows 100,000 written rows a day for the whole account. Then every call failed until 00:00 UTC with "Exceeded allowed rows read or written in Durable Objects free tier": edits did not arrive, and stored pages stayed old. Nothing uses it any more. Its class `CacheMetadata` stays in the website, because Cloudflare keeps its data only with it, and because earlier versions need it.
- Every new version of the website starts its own set of pages in the folder `pages/v1`. Files of earlier versions stay, about 30 MB for each.
- Never delete the storage `ansiom-website-response-store-cache-bodies` or the Durable Object to refresh the website. Saving again, or "Retry" in the panel, does it.
