# 1. Project audit

> **Update, 25 December 2026:** photos and PDFs are now stored by the project itself, and Cloudinary was removed. See [report 12](12-old-website-independence.md). The text below describes the state of 24 December.

Date: 24 December 2026. All work was done on a local copy. Nothing was deployed or pushed.

## What the project is

| Part | Technology | Size |
|---|---|---|
| Website | Next.js 16.5, React 19, TypeScript, Tailwind 4, English and Hindi | 25 public page files, 181 pages built, 88 addresses in the sitemap |
| Admin panel | Same Next.js project, under `/admin` | 16 page files, 3 roles |
| API | Spring Boot 4.2, Java 21 | about 20 controllers, 17 entities |
| Database | PostgreSQL 18 with Flyway | 6 migrations |
| Files | Cloudinary, uploaded directly from the browser with a signed ticket | Nothing is stored on the server's disk |
| Email | SMTP, through an outbox table with retries | |

## State before the audit

| Check | Result |
|---|---|
| Lint, types | 0 errors |
| Website unit tests | 44 of 44 passed |
| npm audit | 0 known vulnerabilities |
| Production build | Passed, no warnings |
| API tests on a real PostgreSQL 18 | 80 of 80 passed |
| Admin browser tests | 103 passed, 4 failed (2 causes, each on phone and desktop), 3 skipped on purpose |
| Public browser tests | 93 passed, 3 failed (2 causes) |

The project is not a Git repository. Instead of a branch, a safety copy was made before the first change (477 entries, archive tested). It leaves out `.env` files and everything that can be rebuilt.

## How testing was kept away from real data

- Tests run on a second, throwaway copy of the whole system: website `localhost:3100`, API `localhost:8082`, its own database, a mail catcher and a stand-in for Cloudinary. It is deleted afterwards.
- Your own local database was not changed: 5 enquiries, 29 machines, 6 articles, last activity entry on 20 December.
- No email left the computer.

### Contacts with live services during the audit

| What | When | Effect |
|---|---|---|
| One small test upload to Cloudinary, to check the key | 24 December, before the restriction was given | Refused with 403, nothing stored |
| Photo downloads from ansiomtech.com by the local website | 18 to 20 December, 199 saved picture sizes | Read only |
| Photo downloads from ansiomtech.com during a screenshot and a Lighthouse run | 24 December, about 19:45 to 20:05. 16 saved copies in the Lighthouse run and at least 2 timeouts. The number of the screenshot run is unknown | Read only. My first block missed the photo service of Next.js |

After the last one, the test website was cut off at the level of network connections (`frontend/tests/offline.mjs`). A test proves in every run that the block works. A few more failed download attempts earlier in the audit cannot be ruled out, because failed downloads leave no trace.

## Remarks

- `.github/modernize/` holds files of a Java upgrade extension for the code editor. They were not made by this project and were left alone.
- The 48 seeded photos and catalogues still live on ansiomtech.com. See report 7.
