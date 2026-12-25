# 04 · API list

Updated in Phase 2 to match what was built.

Base path `/api/v1`. JSON only. Swagger UI runs locally and is switched off in production.

## Conventions

**Errors** follow RFC 9457 (`application/problem+json`):

```json
{
  "type": "https://ansiomtech.com/problems/validation-failed",
  "title": "Validation failed",
  "status": 400,
  "code": "VALIDATION_FAILED",
  "traceId": "a1b2c3",
  "errors": [{ "field": "phone", "message": "Enter a valid phone number" }]
}
```

**Lists** take `page` (from 0), `size` (default 20, max 100) and `sort`, and return `{ "items": [], "page": 0, "size": 20, "totalItems": 26, "totalPages": 2 }`.

**Language** is `?locale=en|hi`; missing Hindi fields fall back to English and are flagged.

**Status codes:** 400 invalid · 401 not signed in · 403 wrong role · 404 not found · 409 edited by someone else, duplicate or still in use · 422 not ready to publish · 429 too many requests.

## Public

| Method | Path | Notes |
|---|---|---|
| GET | `/divisions` | With categories and machine counts |
| GET | `/categories`, `/categories/{slug}` | |
| GET | `/machines` | Filters: `division`, `category`, `industry`, `featured`, `q` |
| GET | `/machines/{slug}` | Specs, media, hotspots, related machines. FAQs come from `/faqs?machine=` |
| GET | `/industries`, `/industries/{slug}` | |
| GET | `/pages`, `/pages/{slug}` | Buyer-search and city pages |
| GET | `/blog/posts` | Filters: `category`, `author`, `q` |
| GET | `/blog/posts/{slug}` | With related posts |
| GET | `/blog/categories` | |
| GET | `/testimonials` | Verified only |
| GET | `/faqs` | Filters: `machine`, `page` |
| GET | `/banners` | Active only |
| GET | `/settings` | Public settings only |
| GET | `/redirects`, `/sitemap` | Used by the website build |
| POST | `/enquiries` | Returns 201 and the reference |
| POST | `/newsletter/subscribe`, `/newsletter/confirm`, `/newsletter/unsubscribe` | |

**`POST /enquiries`:** 5 per 10 minutes and 20 per day per IP address (many Indian mobile users share an address, so the limits are configurable). Honeypot hits get a normal-looking reply and are stored as spam. An `Idempotency-Key` header stops double submissions on slow networks. CAPTCHA (Cloudflare Turnstile) is off by default.

## Sign-in

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/login` | 15-minute access token in the body; 7-day refresh token in an HttpOnly cookie |
| POST | `/auth/refresh` | Rotates the refresh token; reuse of an old one signs out every session in its family |
| POST | `/auth/logout` | |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Same reply whether or not the email exists |
| GET, PUT | `/auth/me` | |
| PUT | `/auth/me/password` | Signs out other devices |

Five failed logins lock the account for 15 minutes.

## Admin (`/admin/...`)

"CRUD" means GET list, POST, GET `/{id}`, PUT `/{id}`, DELETE `/{id}`.

| Resource | Endpoints | SUPER_ADMIN | SALES | CONTENT |
|---|---|---|---|---|
| Dashboard | GET `/admin/dashboard/enquiries?from&to` | ✔ | ✔ | none |
| Dashboard | GET `/admin/dashboard/content` | ✔ | none | ✔ |
| Enquiries | GET list, GET `/{id}`, PATCH `/{id}`, DELETE `/{id}`, POST `/{id}/restore` | ✔ | ✔ | none |
| | POST `/{id}/notes`, POST `/bulk`, GET `/assignees`, GET `/export?format=csv\|xlsx` | ✔ | ✔ | none |
| | DELETE `/{id}/permanent` | ✔ | none | none |
| Machines | CRUD, PUT `/order`, POST `/{id}/publish`, `/unpublish`, `/duplicate` | ✔ | read | ✔ |
| | PUT `/{id}/translations/{locale}`, `/{id}/specs`, `/{id}/points`, `/{id}/hotspots`, `/{id}/media` | ✔ | none | ✔ |
| Divisions, categories, industries | CRUD, PUT `/order` | ✔ | read | ✔ |
| Media | GET, POST `/signature`, POST, PUT `/{id}`, DELETE `/{id}` | ✔ | none | ✔ |
| Pages | CRUD, publish, unpublish | ✔ | none | ✔ |
| Blog | CRUD on `/blog/posts` (publish, unpublish), `/blog/categories`, `/blog/authors` | ✔ | none | ✔ |
| Testimonials, FAQs, banners | CRUD, PUT `/order` | ✔ | none | ✔ |
| Redirects | CRUD | ✔ | none | ✔ |
| Newsletter | GET, GET `/export`, DELETE `/{id}` | ✔ | ✔ | none |
| Site settings | GET, PUT | ✔ | none | none |
| Users | CRUD, POST `/{id}/reset-password`. DELETE switches the account off | ✔ | none | none |
| Audit log | GET | ✔ | none | none |

- Sales staff can see all enquiries, not only their own. Tell me if you want that restricted.
- Uploads go to the API, which reads the file, checks it and stores it (changed on 25 December 2026, before that Cloudinary). Limits: image 10 MB, PDF 20 MB, `.glb` 5 MB, video 100 MB.
- A media file in use cannot be deleted; the reply lists where it is used.
- PATCH `/admin/enquiries/{id}` sets status, assigned person and spam flag together, and needs the `version` last read.
- Enquiry filters: `q`, `status`, `machineId`, `assignedToId`, `unassigned`, `city`, `source`, `from`, `to`, `spam`, `deleted`.
- CSV exports neutralise cells that begin with `=`, `+`, `-` or `@`; Excel exports store every cell as text.

## Between backend and website

| Direction | Path | Use |
|---|---|---|
| Backend to website | POST `/api/revalidate` | Refreshes affected pages after publishing; protected by a shared secret |
| Monitoring | GET `/actuator/health` | Only status is public |
