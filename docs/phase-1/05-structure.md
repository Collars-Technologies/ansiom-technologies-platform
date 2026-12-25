# 05 · Folder structure and how the parts fit

> Changed since: files are stored by the project itself (later Cloudflare R2) and the website is prepared for AWS Amplify. See [the deployment guide](../deployment/free-tier-deployment-guide.md).

```mermaid
flowchart LR
  V[Visitor] --> N[Next.js website on Vercel]
  A[Staff at /admin] --> N
  V -->|enquiry| S[Spring Boot API on the VPS]
  A -->|signed-in requests| S
  N -->|reads content| S
  S -->|refresh pages| N
  S --> P[(PostgreSQL)]
  S --> M[Email provider]
  N --> C[Cloudinary files]
```

Public pages are pre-built and refreshed when content changes. If the API is down, visitors still see the site, and the quote form offers WhatsApp with the message already filled in.

Planned addresses: `ansiomtech.com` for the website and `api.ansiomtech.com` for the API. Sharing one domain lets the sign-in cookie stay strict.

```text
Anisome/
├─ CLAUDE.md  README.md  CHANGELOG.md  TODO_CONTENT.md
├─ docker-compose.yml  .env.example          (Phase 2)
├─ docs/
│  ├─ phase-1/                               audit and plan
│  └─ seed/live-catalogue.json               untouched copy of the live data
├─ backend/                                  (Phase 2)
│  ├─ pom.xml  Dockerfile
│  └─ src/
│     ├─ main/java/com/ansiom/api/
│     │  ├─ common/      errors, paging, auditing, rate limiting
│     │  ├─ config/      CORS, OpenAPI, mail, storage
│     │  ├─ security/    JWT, refresh tokens, roles
│     │  ├─ catalogue/   divisions, categories, machines, industries
│     │  ├─ enquiry/     enquiries, notes, export, dashboard
│     │  ├─ content/     blog, pages, testimonials, FAQs, banners
│     │  ├─ media/  mail/  settings/  newsletter/  user/  audit/
│     ├─ main/resources/
│     │  ├─ application.yml
│     │  ├─ db/migration/    V1__catalogue.sql and so on
│     │  └─ templates/mail/  English and Hindi emails
│     └─ test/java/          unit tests, plus integration tests on real PostgreSQL
└─ frontend/                                 (Phase 3 onwards)
   ├─ messages/en.json  hi.json
   ├─ public/
   ├─ tests/                 unit/ and e2e/ (Playwright)
   └─ src/
      ├─ app/
      │  ├─ [locale]/        public pages, matching 02-sitemap.md
      │  ├─ admin/           admin panel, loaded separately
      │  ├─ api/revalidate/
      │  └─ sitemap.ts  robots.ts
      ├─ components/  ui/ layout/ machines/ forms/ sections/ motion/ three/
      ├─ lib/         API client, SEO, phone, analytics
      └─ i18n/       languages and links
```

Each backend feature folder holds its own controller, service, repository, entities and DTOs, so a change to enquiries stays in one place.

## Versions (checked 18 December 2026)

| Part | Version | Note |
|---|---|---|
| Spring Boot | **4.2** recommended | Your brief says 3. The last 3.x line (3.5) stopped getting free fixes on 30 June 2026 |
| Java | 21 | As requested. This PC has JDK 24, so builds target 21 and Docker uses a Java 21 image |
| PostgreSQL | 18 | 19 is one month old |
| Next.js / React | 16 / 19 | |
| Tailwind CSS | 4 | |
| three / fiber / drei | 0.187 / 9 / 10 | |
| GSAP / Motion / Lenis | 3.15 / 15 / 1.3 | Motion is the new name of Framer Motion |

Exact versions and their compatibility get confirmed when each project is created.

Phase 2 was built with exactly these backend versions (Spring Boot 4.2.1).

## Two things about this PC

1. **OneDrive.** The project is inside a OneDrive folder. OneDrive will try to sync `node_modules` and build output, which slows builds and can lock files. I suggest moving it to somewhere like `C:\dev\ansiom` before Phase 2.
2. **Git.** The folder is not a Git repository yet. I suggest starting one at the beginning of Phase 2.

## Useful tools

Playwright for browser tests from Phase 3, Context7 for current framework documentation, and GitHub for CI in Phase 8.
