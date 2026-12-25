# 5. Security review

A defensive review of the code plus tests on the local copy. No attack was made on any outside system. No open P0 or P1 security problem was found.

## Verified

| Area | Finding | How |
|---|---|---|
| Passwords | BCrypt, strength 12. Account lock and password rules | Code, API tests |
| Sessions | Access token for 15 minutes, held in memory only. Refresh token in an HttpOnly, SameSite=Strict cookie, changed on every use. Reuse of an old one signs everybody out | Code, API and browser tests |
| Role changes | The user is read on every request, so a deactivated person is out at once | Code, API tests |
| Roles | Unknown admin addresses are refused by default. Every page was opened with every role | Browser tests |
| SQL | All values are bound parameters | Code search |
| Stored scripts | Article text is cleaned on the server. A script and an `onclick` in a test article did not reach the page | Full-system test |
| Uploads | Only signed-in staff with the right role. The server reads the file itself: the content decides the type, not the name. Photos are drawn anew, which removes hidden content and place data. Disguised, empty and too large files are refused | API and full-system tests |
| Form abuse | 5 enquiries per 10 minutes and 20 per day per visitor, hidden trap field, double-send protection | Tests |
| Limits behind Cloudflare | With `CLIENT_IP_HEADER=CF-Connecting-IP` each visitor has an own limit, and a forged `X-Forwarded-For` does not help | Measured in a container set up like Render |
| Secrets | None in the source or in the browser scripts. A test searches all scripts of the public and login pages | Search and test |
| CORS | Only the addresses in `ALLOWED_ORIGINS` | API tests |
| API documentation | Off unless `SWAGGER_ENABLED=true` | Measured: 404 |
| Exports | Cells that look like formulas are made harmless | API tests |
| Libraries | npm audit: 0 vulnerabilities. 174 Java libraries checked against the OSV database on 26 December 2026: 0 known problems | npm audit, OSV |

## Improved in this audit

- Added `Strict-Transport-Security` (one year, this host only) and a `Content-Security-Policy` that blocks framing, foreign form targets, plug-ins and a changed base address.
- A public build now stops when the website or API address is not https.

## Added on 25 December

- With a public https address the API refuses to start while a setting is unsafe: insecure cookies, open API documentation, http addresses, the local mail catcher, missing refresh secret, or a file folder that would vanish. It names each problem.
- The connection to the database checks the server's certificate. Tested: a false certificate is refused.
- The Cloudinary settings were removed from `.env`. Backups with secrets lie outside the project.
- Emails to customers never contain text typed by the visitor, so the form cannot be used to send messages to strangers.

## Remaining

| Priority | Point | Advice |
|---|---|---|
| P1 | The Cloudinary secret and the local admin password were shown in a chat | Delete the Cloudinary key. It is not needed any more. Use new secrets online: [checklist](../deployment/production-launch-checklist.md) |
| P2 | The policy does not limit scripts yet. Static Next.js pages need inline scripts, and a strict policy would need a dynamic website | Accept, or revisit later. Article text is cleaned on the server |
| P2 | The rate limiter lives in the memory of one server | Fine for one instance. Needs a shared store for more |
| P3 | No automatic scan of Java libraries | Add one to the CI in Phase 8 |
| P3 | No second factor for admins | Consider for SUPER_ADMIN |
