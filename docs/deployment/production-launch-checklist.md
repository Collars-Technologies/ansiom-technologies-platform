# Checklist before going live

## 1. Secrets: treat the old ones as known to others

- [ ] **Cloudinary**: delete the key that was sent in a chat. The website no longer uses Cloudinary, so no new key is needed
- [ ] New admin password. The local one was shown in a chat
- [ ] New `JWT_SECRET`, `REVALIDATE_SECRET` and database password, used only online
- [ ] Set them in the settings pages of Render and Netlify, never in files or chats
- [ ] Two-step sign-in for Netlify, Render, Neon, Cloudflare, Resend, Hostinger and the code storage

## 2. Only you can supply

- [ ] Registered company name (`LEGAL_NAME`). A public build stops without it
- [ ] Privacy Policy and Terms checked by a lawyer
- [ ] Confirm the rights to all pictures: [list](../image-attribution.md)
- [ ] Photos for the 3 machines without one, and larger originals for the small ones: [photo report](../qa/10-machine-image-audit.md)
- [ ] Doubtful specs and the other open points in [TODO_CONTENT.md](../../TODO_CONTENT.md)

## 3. Test address first

- [ ] Database, files, email, API and website set up as in the [guide](free-tier-deployment-guide.md)
- [ ] Settings check passed: the API starts with the https address
- [ ] Upload a photo, replace it, and see it on the website
- [ ] Edit a machine, an article and a banner, and see each one after reloading
- [ ] Send an enquiry after the API slept for 20 minutes. Measure the wait
- [ ] Sign in as SUPER_ADMIN, SALES and CONTENT
- [ ] Try "View in your workshop" on a real Android phone and an iPhone
- [ ] Restore a backup into a second database

## 4. Switch the domain

- [ ] Export old enquiries from the old website
- [ ] Note all present DNS records
- [ ] Change only the website records. Leave MX and mail records
- [ ] `SITE_INDEXABLE=true`, build again
- [ ] Open ten old addresses. Each one leads to the right new page
- [ ] Send the new sitemap in Google Search Console

## 5. Afterwards

- [ ] Weekly database backup outside the provider
- [ ] Monthly look at the usage pages of all five services
- [ ] Alert when the website is down. It must ask the website, not the sleeping API
- [ ] Automatic tests and a scan of the Java libraries for every change (Phase 8)
