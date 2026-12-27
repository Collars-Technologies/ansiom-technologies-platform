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
2. It calls `POST /api/revalidate` with the names of what changed. An edit inside one machine sends one name, `category-…`, which covers its page, similar machines and all lists with its card. Only a new name, address or status sends `machine`, which also covers menus and the site map.
3. The website removes the stored pages with these names, in both languages. Other pages stay stored.
4. When the edits have stopped for 4 seconds, the API clears the same names once more. This also removes copies that Cloudflare took during the first call. Pages that began before a clearing are not kept: `frontend/page-store-fixes.ts` corrects the page store for that while building.
5. The API then opens the changed pages, while it is awake itself. So no visitor waits for a sleeping API.

A failed call is tried again after 1, 5 and 30 seconds. After that, pages still refresh within an hour. The panel says "synced to website" only when it has seen the new version on the public page.

`REVALIDATE_URL` at Render must be `https://ansiomtech.com/api/revalidate`, with the same `REVALIDATE_SECRET` as at Cloudflare.

## Limits of the free plan

- Clearing: 5 calls a minute, up to 25 in a row, for the whole account. One saved machine uses 2. If Cloudflare refuses one, it is repeated about once a minute, and the panel shows "Website sync delayed".
- Never delete the storage `ansiom-website-response-store-cache-bodies` or the Durable Object to refresh the website. Saving again, or "Retry" in the panel, does it.
