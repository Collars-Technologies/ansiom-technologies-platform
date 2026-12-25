# Ansiom Technologies (AT CNC) website

Rebuild of [ansiomtech.com](https://ansiomtech.com): a Next.js website, a Spring Boot API and an admin panel.

**Status:** Phases 1 to 6 are built and tested on a local computer. What is missing for going online: [the test summary](docs/qa/08-final-summary.md).

## Run the API on your computer

You need Docker Desktop. On a new computer, first copy `.env.example` to `.env` and fill in the blanks.

```powershell
docker compose up -d --build --wait
```

| Open | What it is |
|---|---|
| http://localhost:8080/swagger-ui.html | Every API endpoint, with a button to try each one |
| http://localhost:8080/api/v1/machines | The machine list |
| http://localhost:8025 | Every email the API sends locally. None reach real people |

To try the admin endpoints, sign in with `POST /api/v1/auth/login` using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from your `.env` file. Copy the `accessToken` into **Authorize** at the top. It lasts 15 minutes.

## Run the website

Start the API first, because the website reads its content from it. You need Node 24. On a new computer, copy `frontend/.env.example` to `frontend/.env.local` and give `REVALIDATE_SECRET` the same value as in `.env`.

```powershell
npm --prefix frontend install
```

```powershell
npm --prefix frontend run build
```

```powershell
powershell -File scripts/start-ansiom.ps1
```

The last command starts Docker, the API and the website without a window, and leaves alone whatever already runs. Add `-Restart` to restart the API and the website.

| Open | What it is |
|---|---|
| http://localhost:3010 | The website in English |
| http://localhost:3010/hi | The website in Hindi |
| http://localhost:3010/admin | The admin panel. Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from your `.env` file |
| http://localhost:3010/style-guide | Colours, type, buttons and form fields on one page |

This project uses port 3010, so another project can use port 3000 at the same time.

## Start by itself after a PC restart

Switched on for this PC. After you sign in to Windows, allow a few minutes. What happened is written to `start.log`.

Switch it on, for example on another PC:

```powershell
powershell -File scripts/autostart.ps1
```

Switch it off:

```powershell
powershell -File scripts/autostart.ps1 -Remove
```

## Stop

Stop the website:

```powershell
Stop-Process -Id (Get-NetTCPConnection -LocalPort 3010 -State Listen).OwningProcess
```

Then stop the API. Your data and photos are kept, unless you add `-v`:

```powershell
docker compose down
```

## Documents

1. [Questions for you](TODO_CONTENT.md)
2. [Audit of the live site](docs/phase-1/01-site-audit.md)
3. [Sitemap](docs/phase-1/02-sitemap.md)
4. [Database schema](docs/phase-1/03-database.md)
5. [API list](docs/phase-1/04-api.md)
6. [Folder structure and versions](docs/phase-1/05-structure.md)
7. [Design system](docs/phase-1/06-design-system.md)

## Folders

| Folder | Contents |
|---|---|
| `frontend/` | Website: [how it is organised and tested](frontend/README.md) |
| `backend/` | API: [how it is organised and tested](backend/README.md) |
| `docs/qa/` | Quality check of December 2026: [summary](docs/qa/08-final-summary.md) |
| `docs/deployment/` | Going online: [guide](docs/deployment/free-tier-deployment-guide.md), [checklist](docs/deployment/production-launch-checklist.md) |
| `docs/phase-1/` | Audit and plan |
| `docs/seed/` | Data copied from the live site, and the script that turns it into the database seed |

`CLAUDE.md` holds the full project brief. Its closing line ("Start now with the FIRST STEP") has been done; the current phase is the one shown above.

## Phases

- [x] 1. Audit and plan
- [x] 2. Backend
- [x] 3. Frontend foundation
- [x] 4. Pages and animations
- [x] 5. 3D viewer
- [x] 6. Admin panel
- [ ] 7. SEO, speed and QA
- [ ] 8. Deployment
