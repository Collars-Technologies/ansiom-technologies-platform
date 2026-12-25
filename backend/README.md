# Backend

Spring Boot 4.2 API on Java 21, with PostgreSQL 18. To run it, see the [main README](../README.md).

## Checks

Needs Docker Desktop, because the tests use a real PostgreSQL in a temporary container.

```powershell
mvn verify
```

This compiles with warnings treated as errors, runs all tests and checks the code format. Fix the format with `mvn spotless:apply`.

## Where things are

| Folder in `src/main/java/com/ansiom/api` | Contents |
|---|---|
| `common` | Errors, paging, rate limits, the shared create/edit/publish logic |
| `security` | Sign-in, tokens, roles. Every access rule is in `SecurityConfig` |
| `catalogue` | Divisions, categories, machines, industries |
| `enquiry` | The public form, the admin list, export, and the email queue |
| `content` | Blog, landing pages, FAQs, testimonials, banners, sitemap |
| `dashboard`, `media`, `newsletter`, `settings`, `user`, `audit`, `mail` | One feature each |

Database changes go into a new file in `src/main/resources/db/migration`. Never edit a migration that has run on a real server.
