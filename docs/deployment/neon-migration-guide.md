# Moving the database to Neon

**Tested on this PC** with PostgreSQL 18: backup, restore, all migrations, lost connections, recovery, and the encrypted connection below (a false certificate is refused, a trusted one works). **Tested with the real Neon** on 26 December 2026, with a cleaned copy in the database `ansiom_staging`: [report](cloud-migration-report.md).

## Prepare

1. Create a project with PostgreSQL 18 in the region next to the API.
2. Take the **direct** address, not the one with `-pooler`. The API opens at most 5 connections itself.
3. Settings of the API:

```
DB_URL=jdbc:postgresql://<host>/<database>?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory
DB_USER=
DB_PASSWORD=
```

`verify-full` also checks that it is really Neon's server. Neon recommends it ([Neon](https://neon.com/docs/connect/connect-securely)). The second part tells Java to use its own list of trusted certificates.

## What is already set

| Setting | Value | Reason |
|---|---|---|
| Connections | 0 to 5 (`DB_POOL_SIZE`) | Idle ones close after a minute, so Neon can sleep |
| Waiting time | 20 seconds | A sleeping database needs a moment |
| Regular questions | none | The email queue looks only when an email is due, and the health check leaves the database alone |
| Table changes | Flyway, at start | Each file runs once. A failed one is undone and the API does not start |

## Move the data

Stop editing in the admin panel first.

1. Make a backup:

```powershell
docker compose exec -T db pg_dump -U ansiom -d ansiom -Fc --no-owner --no-acl -f /tmp/ansiom.dump
```

```powershell
docker compose cp db:/tmp/ansiom.dump "$HOME\Anisome-backups\ansiom.dump"
```

The backup holds customer data and password hashes. Never put it into the code storage.

2. Restore it into the **empty** Neon database. First store the address from Neon in the variable `$env:NEON_URL` in your own window. Do not put it into a file or a chat.

```powershell
docker run --rm -v "$HOME\Anisome-backups:/b" -e NEON_URL postgres:18-alpine sh -c 'pg_restore --no-owner --no-acl --exit-on-error -d $NEON_URL /b/ansiom.dump'
```

3. Compare the counts of machines, articles and enquiries on both sides. Start the API only then.

The backup contains your local admin account. Change its password right after the first login.

## Later changes of the tables

1. Make a backup, or a Neon branch.
2. Try the new version on that branch.
3. Only then update the live API. Files in `db/migration` that already ran must never be edited.

## Backups

The free plan keeps up to 6 hours of history and one snapshot ([Neon](https://neon.com/pricing)). That is not a backup. Run `pg_dump` at least once a week, keep the last four, and try a restore every few months.
