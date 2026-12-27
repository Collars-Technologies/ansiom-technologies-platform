# Going online with free plans

> **Now online:** the website runs on Cloudflare Workers, not on Netlify. See [the website on Cloudflare](cloudflare-website.md). The parts about Netlify below are kept only as a second way. API, database, files and email are as described here.

Limits were read on the providers' own pages in December 2026. Read them again before you sign up, because they change.

## The setup

| Part | Service | Cost per month | What to know |
|---|---|---|---|
| Website | Netlify, plan **Free** | 0 | 300 credits a month, commercial use allowed. **At the limit the website pauses until the next month** ([Netlify](https://www.netlify.com/pricing/)). See "Netlify credits" below |
| API | Render, free web service | 0 | **Render itself says not to use free services for production** ([Render](https://render.com/docs/free)). It sleeps after 15 minutes |
| Database | Neon, free plan | 0 | 1 GB, sleeps after 5 minutes, short history |
| Photos and PDFs | Cloudflare R2 | 0 up to 10 GB | Needs a pay-as-you-go subscription with a card on file |
| Email sending | Resend, free plan | 0 | 100 emails a day, 3,000 a month |
| Domain and mailbox | Hostinger, as today | as today | Nothing changes for the mailbox |

**My advice:** use this for a trial. For real customers, pay for the smallest Render service that does not sleep ([prices](https://render.com/pricing)). It is the one weak part of the free setup: after a pause, the quote form and the admin login wait two minutes or more. The website itself stays fast, because its pages are stored.

## Limits against expected use

| Service | Free per month | This project today |
|---|---|---|
| [Render free](https://render.com/docs/free) | 750 hours, 512 MB memory, 0.1 CPU | About 250 to 290 MB used |
| [Neon free](https://neon.com/pricing) | 100 compute hours per project, 1 GB, 5 GB transfer | The database is a few MB. It can sleep, because the API does not ask it anything while idle |
| [R2](https://developers.cloudflare.com/r2/pricing/) | 10 GB, 1 million writes, 10 million reads, no transfer fee | 184 files, about 20 MB |
| [Resend free](https://resend.com/docs/knowledge-base/account-quotas-and-limits) | 3,000 emails, 100 a day | Two emails per enquiry, so up to 50 enquiries a day |

### Netlify credits

One new version of the website costs 15 credits, 1 GB of traffic 20, and 10,000 requests 2 ([Netlify](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/)). Computing time comes on top. So 300 credits are, for example, 5 new versions, 8 GB and 100,000 requests, with a little left.

- Edits in the admin panel are not new versions. They cost only computing time.
- Photos and PDFs come from R2 and do not count.
- Every push to `main` makes a new version, unless automatic publishing is switched off at Netlify. Switch it off.

## The choice of the website host

Netlify is the chosen host. The settings for Amplify stay in the project as a second way.

| Host | Result |
|---|---|
| **Netlify** | Says it supports Next.js 16, refreshing after edits and work after a request ([Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/)). `proxy.ts` runs there with small limits that this website does not touch. Not yet run on Netlify itself |
| **AWS Amplify** | Supports Next.js 16 and its `proxy.ts`, which this website uses for languages ([AWS](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html)). The real Amplify build was made here and its two parts were run on this PC. Pages, languages, forwarding and refreshing worked |
| Cloudflare Workers | Builds and runs with OpenNext too. But support for `proxy.ts` is marked experimental ("use at your own risk"), and the free plan gives each request 10 ms of computing time ([Cloudflare](https://developers.cloudflare.com/workers/platform/limits/)). Cloudflare says server-rendered pages typically need 10 to 20 ms. Second choice |
| Cloudflare Pages | Only for websites without a server part. Not possible |
| Vercel Hobby | For private use only. Not for a company website |

## Steps

Do them in this order. Use a test address first, for example `staging.ansiomtech.com` and `api-staging.ansiomtech.com`. Website and API must share the domain, or the admin login does not work.

These test addresses need two new DNS records (CNAME) at Hostinger and touch neither the website nor the mail. Do not loosen the cookie rules instead: that would weaken every admin login. Netlify could also pass `/api/v1` on to Render, so that both share one address. But Netlify gives up after 26 seconds ([Netlify](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/)), and Render needs longer to wake up. All visitors would also share one limit for messages.

1. **New secrets.** Follow the first part of the [launch checklist](production-launch-checklist.md). Never reuse values from this PC.
2. **Code storage.** The code is on GitHub. **It is public at the moment.** It holds no secrets or customer data, but anybody can read it, the open points and the security notes. Private is the better choice. Check that `.env` is not in it. Give Netlify and Render access to this one repository only.
3. **Database.** [Neon guide](neon-migration-guide.md).
4. **Files.** [R2 guide](r2-migration-guide.md).
5. **Email.** [Email guide](email-setup-guide.md).
6. **API on Render.** Choose New, then Blueprint, and the repository. The file `render.yaml` creates one free web service in Singapore and asks for the missing values below. Choose the same region for the database. New versions start only by hand.
7. **Website on Netlify.** New project from the repository. The file `netlify.toml` holds the build settings. Enter the values below **before** the first build. The API must be awake during the build, so open its health address first.
8. **Addresses.** Add the two addresses at Netlify and Render. They show which DNS records are needed. Keep the MX and mail records as they are.
9. **Test** with the list in the launch checklist.

### Settings of the API

| Name | Value |
|---|---|
| `SITE_URL`, `ALLOWED_ORIGINS` | `https://` address of the website |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | From Neon |
| `JWT_SECRET` | Made by Render |
| `REVALIDATE_SECRET` | New random value, 48 bytes or more. The same at Netlify |
| `REVALIDATE_URL` | Website address plus `/api/revalidate` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Only for an empty database. Remove them after the first login |
| `SECURE_COOKIES` | `true` |
| `SWAGGER_ENABLED` | `false` |
| `CLIENT_IP_HEADER` | `CF-Connecting-IP` |
| `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY` | See the email guide |
| `MEDIA_STORAGE`, `MEDIA_PUBLIC_URL`, `S3_...` | See the R2 guide |

With an https `SITE_URL` the API refuses to start while one of these settings is unsafe, and names it.

### Settings of the website

`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `REVALIDATE_SECRET`, `LEGAL_NAME`, and `SITE_INDEXABLE=true` only for the real address. Test addresses must stay hidden from Google.

**With only the free addresses** (`...netlify.app` and `...onrender.com`) the public pages work, but the admin login does not, because they do not share a domain. Use a subdomain for the real test.

## How the sleeping API is handled

- Pages are stored by the website and stay online while the API sleeps.
- The quote form wakes the API at the first tap, says that it is still working, and waits up to 150 seconds.
- After an edit, all pages are rebuilt at once while the API is awake.
- Nothing pings the API to keep it awake. That would go around the free plan's rules.

## Going back

- Website: Netlify keeps earlier builds. Choose the last good one.
- API: Render can return to an earlier version. The database only moves forward, so make a backup before every version that contains a new file in `db/migration`.
- Files: change `MEDIA_STORAGE` and `MEDIA_PUBLIC_URL` back, see the R2 guide.
- Domain: note the old DNS records before changing them.

## Only a test online can show

- Speed and wake-up time on Render, and whether Neon and Render wake up well together
- Whether rebuilding all pages after an edit finishes within Netlify's time limits
- Real email delivery, real R2 uploads, certificates and addresses
