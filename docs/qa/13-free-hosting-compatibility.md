# 13. Free hosting: what fits

Nothing was deployed. "Tested here" means on this PC. Provider facts were read in December 2026. The steps are in the [deployment guide](../deployment/free-tier-deployment-guide.md).

| Part | Fits? | Tested here | Only a real account can show |
|---|---|---|---|
| Website on AWS Amplify Basic | **Yes** | Real Amplify build, both parts run and answered correctly | Time limits, certificates, speed |
| Website on Cloudflare Workers Free | Risky | Build and local run fine | Whether 10 ms computing time per request is enough |
| API on Render Free | **Trial only** | Size, memory and wake-up in a container with the same limits | Real speed |
| Database on Neon Free | **Yes** | PostgreSQL 18, encrypted connection, lost connections, backup and restore | Wake-up time |
| Files on Cloudflare R2 | **Yes** | Complete move and return with a local S3 server | Real keys and address |
| Email with Resend | **Yes** | Imitated service: success, limit reached, outage, wrong key | Delivery, spam rating |

## The feature that decides about the host

The website uses `src/proxy.ts` (Next.js 16.5.3). It picks the language and forwards old addresses, and it runs on Node.js.

- **Amplify** supports it from Next.js 16.2 ([AWS](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html)). Adapter `@aws-amplifygen3/adapter-nextjs` 1.1.1.
- **Cloudflare Workers** with OpenNext 1.21.2 has only experimental support. Its build prints "Use at your own risk" ([OpenNext](https://opennext.js.org/cloudflare)). The program was 10.1 MB, 2.1 MB packed.
- **Vercel Hobby** is not for companies and was left out.

## API at Render Free size

Container with 512 MB and a tenth of a processor, empty database at the first start.

| | Result |
|---|---|
| First start with all 8 table changes | 230 s |
| Later start (this is the wake-up) | 143 s |
| Memory | 247 MB, after photo uploads 290 MB. Never out of memory |
| Machine list | 3.4 s first, then 1.5 s |
| Enquiry | 2.1 s first, then 1.1 s |
| Login | 7.4 s first, then 4.2 s. Slow on purpose, because passwords are checked with a strong method |
| Photo upload, 4 megapixels | 13.7 s first, then 5.7 s |

Measured before the last small sign-in fix (B-28), which does not affect these values.

The report of 24 December shows 106 s for the wake-up. Today's 143 s is **slower**. Part of it is the new file storage and email code, part is this PC, whose speed changes a lot. Two equal starts today differed by 10 percent. The value without any preparation was 302 s.

Tried to make it faster, at 0.2 processor:

| Idea | Start | Decision |
|---|---|---|
| As it is | 46 to 61 s | |
| Simple memory cleaner | 40 s | Not used. Java already picks it at this size, so the difference is chance |
| Load parts only when needed | 38 to 51 s | Not used. Faults would show only at the first visitor instead of at the start |
| Spring prepared during the build | 50 to 54 s against 55 to 61 s | Not used. About 10 percent, but the email and storage choice would be fixed while building |

**The wake-up cannot be repaired by tuning.** Render also shows its own waiting time on top. For daily work take a paid service that does not sleep.

## Extra costs to expect

- None as long as the limits hold. Amplify Basic stops instead of billing. R2 can bill above 10 GB, because it needs a card.
- Recommended: the smallest paid Render service ([prices](https://render.com/pricing)).
- Domain and mailbox at Hostinger as today.
