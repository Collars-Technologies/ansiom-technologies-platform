# 9. Photos and files: how they were tested

All tests used the real admin panel in a browser and a throwaway copy of the system. The tests look at the **colour of the pixels on the screen**, not only at addresses, so a cached old photo would be noticed.

## Replacing a photo

| After this step the new photo was seen | Result |
|---|---|
| Machine page, machine list, category, home page, Hindi | Passed |
| Reload and hard reload | Passed |
| A new visitor | Passed |
| Admin signed out and in again | Passed |
| Website restarted | Passed |
| API restarted | Passed |
| Containers deleted and made anew | Passed |

## A new machine from start to end

Create, add photos, choose the main photo, add a PDF, mark for the home page, publish. Then: change name, replace photo, add and remove photos, change specs, take off the home page, hide, show again, delete. Every step was checked on the public website as a new visitor. **Passed.**

## Other checks, all passed

| Test | What it covers |
|---|---|
| Library | Replacing a file changes it everywhere it is used, also article pictures and banners |
| Refused files | Wrong type, empty, too large, a program renamed to `.jpg`. Each with a clear reason |
| Outage | Storage away or connection cut: clear message, nothing half stored, second try works |
| More than 100 machines and files | Lists stay complete and searchable |
| Quick edits one after the other | The last state wins |
| S3 storage | Upload, read, list, delete, wrong key, and [moving all files](../deployment/r2-migration-guide.md) |

## When does a change show?

- **Next page load.** No new build is needed. A page that is already open keeps its content until it is reloaded.
- After several edits within seconds, a page can show the version before the last one for some seconds. Then it is corrected by itself.
- Every photo gets a new address when it is replaced. So browsers can keep photos for a year and still never show an old one.

## Rules for files

| Kind | Allowed | Stored as |
|---|---|---|
| Photo | JPG, PNG, WebP up to 10 MB. Large photos are made smaller | WebP in three sizes, without place and camera data |
| Catalogue | PDF up to 20 MB | unchanged |
| 3D model | GLB up to 5 MB | unchanged |
| Video | up to 100 MB | unchanged |

## Seen live in the browser, 25 December 2026

Done by hand in the browser of the Claude app, on the local copy, with the machine "Double Head Statue Making CNC".

| Step | Seen on the public website |
|---|---|
| [Before](screenshots/photo-test-1-before.jpg) | "Photo on request" |
| [Photo A uploaded](screenshots/photo-test-2-uploaded.jpg) | Photo A on the machine page and in the list |
| [Replaced by photo B](screenshots/photo-test-3-replaced.jpg) | Photo B on five pages in English and Hindi, photo A on none |
| Photo removed | "Photo on request" again |

### A new machine from start to end

A temporary machine was made in the panel, with one main photo and three gallery photos, published and shown on the home page.

| Step | Seen |
|---|---|
| Published | [Home page](screenshots/qa-machine-1-home-before.jpg), [all machines](screenshots/qa-machine-4-catalogue.jpg), [category page](screenshots/qa-machine-3-category.jpg) and [its own page](screenshots/qa-machine-2-page-before.jpg) with all four photos |
| Main photo replaced | New photo on the [home page](screenshots/qa-machine-5-home-replaced.jpg), on [its own page](screenshots/qa-machine-6-page-replaced.jpg) and on seven more pages. The old photo on none |
| Database, API and website restarted | Machine, texts and all photos still there |
| Machine archived, then deleted with its five files | Gone from every page. Its address answers "not found" |
| Client data compared before and after | All 36 tables compared and all stored files are identical |
