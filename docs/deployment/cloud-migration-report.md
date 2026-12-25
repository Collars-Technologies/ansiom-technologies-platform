# Moving to Neon and Cloudflare R2: test report

26 December 2026. A cleaned copy of the website ran on this PC with the **real Neon database and the real R2 storage**. Nothing was published. DNS, Hostinger and the mailbox were not touched. Local data is unchanged.

## 1. Summary

| | State |
|---|---|
| Database copy on Neon | Verified against the real service: identical |
| Files on R2 | Verified against the real service: 184 of 184 identical |
| Admin panel tests A to E | Passed in a visible browser |
| Faults found and fixed | 3, one of them only visible with the real Neon |
| Render, Netlify, Resend | Prepared, **not yet run online** |
| Ready for a public start | **No.** See section 10 |

## 2. Backup

Database, media files, settings and the Git commit `804ab22` were saved outside the project. The backup was restored into an empty database server: all 38 tables had the same number of rows. The archive holds 199 media files.

## 3. Neon

| Check | Result |
|---|---|
| Versions | 18.7 here and there |
| Connection | Direct address, encrypted, certificate checked |
| Target | New database `ansiom_staging`. The default database `neondb` is still empty and waits for the real move |
| Left out | Enquiries, notes, emails, admins, sign-ins and the activity log. A search for the private values found none |
| Rows of every table, 23 sequences, 350 rules, 78 indexes | Identical |
| Table definitions, extension `pg_trgm`, 8 Flyway versions | Identical, and accepted by the API |
| Reading and writing | Works |
| Connections cut on the server | The next request succeeds |
| Network to the database cut | Error after 20 seconds, recovers by itself |
| Waking from sleep | First request 9 seconds, no error. The next 2.5 seconds, mostly the distance from this PC to Singapore |
| Size | 10 MB of 1 GB |

| Records | Here | Neon |
|---|---|---|
| Machines | 29 | 29 |
| Categories, English and Hindi texts | 9, 18 | 9, 18 |
| Articles | 6 | 6 |
| Specs | 208 | 208 |
| Photo links of machines | 51 | 51 |
| Files | 62 | 62 |
| Guides and city pages | 11 | 11 |
| Enquiries and admins | not copied | 0, plus one new test admin |

`ansiom_staging` is a separate database on the main branch of the Neon project, not a branch of its own. It shares the free hours with `neondb`.

**Hindi:** categories, divisions and industries have Hindi texts. Machines, articles and guides have none yet, so the Hindi pages show English there.

## 4. Cloudflare R2

| Check | Result |
|---|---|
| Key | Reads and writes only `ansiom-media`. Other buckets, bucket settings and access without a key are refused |
| Dry run | 184 to copy, 0 problems |
| Copy | 184 copied and read back |
| Second copy | 0 sent, 184 already there |
| Compared byte for byte with the backup | 184 identical, 0 different |
| Types | 183 WebP, 1 PDF |
| Storage used | 20.5 MB of 10 GB |

Fifteen local files (five old photos in three sizes) were not copied, because no record uses them. They are still on this PC.

The bucket is private. For these tests a small helper on this PC fetched the pictures. Visitors need an address such as `media.ansiomtech.com`.

## 5. Independence from the old website

All 89 pages of the sitemap were opened: 130 different picture and PDF addresses, all from R2, none missing. 176 internal links, none broken. The old domain appears only in the email address. The website would keep working if the old one disappeared.

## 6. Tests in the visible browser

| Test | Result |
|---|---|
| **A** Replace a photo of "CNC Diamond Wire Saw", twice, then put the original back | Passed. Each time the new photo was in R2 and Neon, on all 18 pages that show the machine, in both languages. The old one was on none |
| **B** New machine with texts in two languages, spec, main photo and two gallery photos | Passed. On 20 pages: home page, catalogue, division, category, own page and related machines. Also in the search and the sitemap |
| **C** Restart of API and website | Passed. Records, photos and the sign-in were still there |
| **D** Failures | Passed after one fix, see below |
| **E** Clean-up | Passed. Only the test items were removed |

![Photo replaced in the admin panel](screenshots/admin-photo-replaced.jpg)
![The same photo on the website](screenshots/website-new-photo.jpg)
![New machine published](screenshots/admin-machine-published.jpg)
![New machine in Hindi](screenshots/website-new-machine-hindi.jpg)
![False file refused](screenshots/admin-false-file-refused.jpg)

| Test D | Answer |
|---|---|
| Upload without or with a false sign-in | Refused (401) |
| Web page named `.jpg`, SVG with script, photo named PDF, empty file | Refused (400) with a clear message |
| 30 MB photo | Refused (413), limit 10 MB |
| Cut-off photo | **Was accepted.** Fixed, now refused |
| R2 refuses the upload | "The file could not be saved. Nothing was changed." No record left behind |
| Same enquiry sent three times at once | Stored once |
| Same machine created twice at once | One created, one refused |
| Saving over somebody else's change | Refused with an explanation |
| Request from a foreign website | Refused |

The Neon dashboard was opened and the tables were looked at. **Not done:** the R2 dashboard. Cloudflare refuses the sign-in inside this browser. R2 was checked over its storage connection instead.

## 7. Faults

| | Fault | State |
|---|---|---|
| B-35 | File library took 7 to 8 seconds with a distant database | Fixed, 1 second |
| B-36 | Cut-off JPG was accepted | Fixed, with a test |
| B-37 | The health check kept Neon awake, which would use up the free hours | Fixed, with a test. Before, Neon stayed awake through 8 idle minutes. After, it slept, and the first request took 9 seconds |

**Open, not urgent:** during a database outage the API answers with the general error 500 instead of 503.

## 8. Automatic tests

On local copies:

| Suite | Passed | Failed | Left out on purpose |
|---|---|---|---|
| API, with layout rules | 113 | 0 | 0 |
| Website units, code rules | 47 | 0 | 0 |
| Full system with outages and restarts | 25 | 0 | 0 |
| Firefox, Safari engine, iPhone, Android, Chrome, all widths | 452 | 0 | 19 |
| Website on port 3010 | 107 | 0 | 1 |
| Admin panel on port 3010 | 105 | 0 | 3 |

The full-system suite passed before the fix of B-37 (health check). A repeat after the fix was **stopped on request before its first test ended**, so it counts as not done. All other suites ran with all fixes.
On the real cloud services the tests of sections 3 to 6 were run, not these suites.

## 9. Security

- None of the 11 real secrets is in the Git history or in the new changes. No customer data is in the repository.
- `.env` files, the credentials file, database backups and media archives are not in Git and never were. A scan of all commits found no secrets.
- Libraries: 0 known problems in npm and in 174 Java libraries.
- Internal addresses and the API documentation are closed.
- **The GitHub repository is public.** Anybody can read the code and these reports. Private is recommended.
- **Replace before going live:** the Neon password, both R2 keys and the Cloudflare token (shown in a chat), the old Cloudinary key and the old admin password.

## 10. What is still missing

**Can it go online now?** The code and settings files are ready. A closed test on Render and Netlify is possible as soon as points 1 to 3 are done. A public start needs all six.

| | Critical blocker | Why |
|---|---|---|
| 1 | New Neon password and new R2 keys | The present ones were shown in a chat |
| 2 | A public address for the photos in R2 | Without it the API refuses to start and no photo is visible |
| 3 | A Resend key | Without it the API refuses to start. Real emails also need a verified sender domain |
| 4 | Website and API on one shared domain | On the free `netlify.app` and `onrender.com` addresses the public pages work, the admin login does not |
| 5 | Registered company name | The build for search engines stops without it, because the legal pages need it |
| 6 | Move of the real data into `neondb` | It is still empty. Only a cleaned test copy is on Neon |

The rest:

| | Needed |
|---|---|
| Your approval | Public start, the real data move, new DNS records, `media.ansiomtech.com` |
| Addresses | Website and API must share a domain, or the admin login does not work: [guide](free-tier-deployment-guide.md) |
| Content | Registered company name, rights to the photos, photos for three published machines (Dual-Pillar Dual-Function Lathe, Single Head Carving and Lathe, Double Head Statue Making): [open points](../../TODO_CONTENT.md) |
| **Render** | Settings checked against Render's published format. Never started there. Free services sleep after 15 minutes, and Render advises against them for production |
| **Netlify** | Netlify's own build tool built the whole website under Linux. Never run on Netlify |
| **Resend** | The code sends over https and was tested with an imitation. No account, no verified sender domain, no real email yet |

## 11. Cost

Expected extra cost: **0 rupees a month while the use stays inside the free limits.** This is not a promise. Limits read on 26 December 2026:

| Service | Free per month | What happens at the limit |
|---|---|---|
| [Netlify](https://www.netlify.com/pricing/) | 300 credits, commercial use allowed. One new version costs 15 | **The website pauses** until the next month |
| [Render](https://render.com/docs/free) | 750 hours | The API stops. Traffic above the limit is charged if a card is on file |
| [Neon](https://neon.com/docs/introduction/plans) | 100 compute hours, 1 GB, 5 GB traffic | The database stops until the next month |
| [R2](https://developers.cloudflare.com/r2/pricing/) | 10 GB, 1 million writes, 10 million reads | **Costs money.** Set an alert |
| [Resend](https://resend.com/docs/knowledge-base/account-quotas-and-limits) | 3,000 emails, 100 a day | The API tries again later |

The size of Neon's server can grow from 0.25 to 2 units by itself. Hours are counted in units, so set the maximum to 0.25 in Neon to make them last longer.

## 12. Going back

Nothing has to be undone: the local website uses its own database and files. After a later public start: at Netlify and Render choose the last good version, and restore the database from the backup into a **new** database, never over the old one. Photos uploaded online are copied back with `--media=copy --from=s3 --to=local`.

## 13. Next steps

1. Make the repository private, or decide that it stays public.
2. Neon and R2: new passwords and keys.
3. R2: connect `media.ansiomtech.com`. The domain must be managed at Cloudflare for that, which is a DNS decision.
4. Resend: account, then the DNS records for a subdomain.
5. Render: new Blueprint, enter the values.
6. Netlify: new project, enter the values, automatic publishing off.
7. Test addresses, then the [checklist](production-launch-checklist.md).
