# Moving photos and PDFs to Cloudflare R2

The API can keep files in a folder (`local`, as on this PC) or in S3 storage (`s3`, such as R2). The database stores only a key, for example `images/seed/diamond-wire-saw.webp`. So nothing in the database changes when the storage changes.

**Tested on this PC** with SeaweedFS, a free S3 server, from the same program that will run online. **Tested with the real R2** on 26 December 2026: [report](cloud-migration-report.md).

## Prepare R2

1. Cloudflare, R2: create the bucket **`ansiom-media`**. Use it only for this website. Do not share a bucket, key or address with another project such as The Memorable Trip.
2. Bucket, **Settings, Custom domains**: connect `media.ansiomtech.com`. The domain must be managed in the same Cloudflare account. Do not use the `r2.dev` address for visitors.
3. Create an API token with **Object Read & Write** for this bucket only. Keep its two keys out of chats and files.
4. No CORS rule is needed: uploads go through the API.
5. Under **Notifications**, set an alert for R2 usage.

## Move the files

Put the values in `.env` on this PC. Leave `MEDIA_STORAGE=local` for now.

```
S3_ENDPOINT=https://<account id>.r2.cloudflarestorage.com
S3_BUCKET=ansiom-media
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_REGION=auto
```

List all files with size and checksum:

```powershell
docker compose run --rm api --media=inventory --in=local
```

Show what would be copied, without copying:

```powershell
docker compose run --rm api --media=copy --from=local --to=s3 --dry-run
```

Copy. Every file is read back and compared. You can run it again at any time: finished files are skipped.

```powershell
docker compose run --rm api --media=copy --from=local --to=s3
```

Check everything once more:

```powershell
docker compose run --rm api --media=verify --in=s3
```

Expected now: `184 files are fine, 0 problems`. Missing or damaged files are listed by name, and the command ends with an error.

## Switch

Set `MEDIA_STORAGE=s3` and `MEDIA_PUBLIC_URL=https://media.ansiomtech.com`, restart the API, then build the website again. Open a few pages and upload one test photo.

**Going back:** set the two values back and restart. The old files are still in the folder. Photos uploaded after the switch exist only in R2, so first copy with `--from=s3 --to=local`.

## Clean up

Shows files that no record uses and that are older than 24 hours. `--delete` removes them.

```powershell
docker compose run --rm api --media=orphans --in=s3
```

## Size and limits

All files together are about 20 MB. R2 lists 10 GB, 1 million writes and 10 million reads a month as free, and no fee for transfer ([Cloudflare](https://developers.cloudflare.com/r2/pricing/)). Every photo is stored in three sizes. Check once a month in Cloudflare: R2, bucket, Metrics.

## Test result, 25 December 2026

| Step | Result |
|---|---|
| Inventory | 62 records, all fine |
| Dry run | 184 to copy, nothing written |
| Copy | 184 copied and checked |
| Copy again | 0 copied, 184 already there |
| One file damaged, one deleted | Both found by name. The next copy repaired exactly these two |
| Wrong key | 184 problems reported, nothing changed |
| Unused file | Listed, deleted, gone |
| Switch to S3 | All 23 pictures of the machine list loaded from the S3 server |
| Switch back | All 23 loaded from the folder again |
