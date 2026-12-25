# 8. Final summary

State of 25 December 2026.

| | Verdict |
|---|---|
| **On this PC** | **READY.** No serious fault is open |
| **Trial online with free plans** | **READY TO SET UP.** The software is prepared. Accounts, secrets and DNS records are missing |
| **Live for customers** | **NOT READY.** It needs a successful trial, a server that does not sleep, your content and Phase 8 |

## What was done

- Own storage for photos and PDFs. All 48 files of the old website are in the project, none is missing. [Report 12](12-old-website-independence.md)
- Photos can be replaced, new machines created, and everything appears on the website with the next page load. [Report 9](09-media-management-testing.md)
- Machine cards and photos revised. [Report 10](10-machine-image-audit.md)
- Email by Resend or mail server, with retries. [Guide](../deployment/email-setup-guide.md)
- Hosting examined with real builds. [Report 13](13-free-hosting-compatibility.md)
- Guides for every step of going online. [Start here](../deployment/free-tier-deployment-guide.md)

## Tests

648 passed, 0 failed, 6 skipped on the final code. [Report 14](14-final-regression-results.md)

## Bugs

| Priority | Found | Fixed | Open |
|---|---|---|---|
| P0 | 0 | 0 | 0 |
| P1 | 3 | 3 | 0 |
| P2 | 13 | 13 | 0 |
| P3 | 14 | 13 | 1 |

All of them: [report 2](02-bug-report.md).

## Still open

- 3 machines have no photo, and many pictures are small or computer-made
- Rights to all pictures are not confirmed
- The free API needs over two minutes to wake up
- Company name, legal texts and doubtful specs: [TODO_CONTENT.md](../../TODO_CONTENT.md)
- The Cloudinary key shown in a chat must be deleted by you
