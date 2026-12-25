# 7. Readiness for going online

State of 25 December 2026. Nothing was deployed. Details per host: [report 13](13-free-hosting-compatibility.md). Steps: [deployment guide](../deployment/free-tier-deployment-guide.md).

## The four blockers of 24 December

| | Then | Now |
|---|---|---|
| B1 | Email impossible on Render Free | Solved in the code: sending by https through Resend. Needs your account and DNS records |
| B2 | Website cannot run on Cloudflare Pages | Solved: AWS Amplify Basic. Real build made and run here |
| B3 | 48 files on the old website | Solved: all in own storage |
| B4 | Cloudinary key without permission | Gone: Cloudinary is not used any more. Files go to R2 with a tested tool |

## What still stops a live start

1. **Accounts and secrets** for AWS, Render, Neon, Cloudflare and Resend. Only you can open them.
2. **A test online.** Real delivery, wake-up time and limits cannot be proved on a PC.
3. **The free API sleeps.** Waking up took 143 seconds here. Render itself advises against free services for production.
4. **Content**: company name, legal texts, rights to the photos, doubtful specs.
5. **Phase 8**: automatic tests, scheduled backups, monitoring.
