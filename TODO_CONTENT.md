# Content to confirm or supply

Until an item is ticked, the site shows either nothing or a marked `[PLACEHOLDER]`. Placeholders never appear in structured data, and a production build fails if a published page still contains one.

Codes such as C6 or S1 refer to [the audit](docs/phase-1/01-site-audit.md).

## Questions for you

"If you say nothing" is what I will build, so you only need to answer where you disagree.

### Needed before Phase 2 (defaults accepted on 18 December 2026)

| # | Question | If you say nothing |
|---|---|---|
| 1 | Which phone number is right: **+91 8290717287** or **+91 8043807466**? The 080 number looks like one of IndiaMART's forwarding numbers; please check | Use +91 8290717287 for calls and WhatsApp |
| 2 | Founded in **2022** or **2024**? Your GST or Udyam certificate shows the date | No year is shown |
| 3 | Spring Boot 3 lost free security updates on 30 June 2026. Move to **Spring Boot 4.2**, supported to December 2027? Java 21 stays | Use Spring Boot 4.2 |
| 4 | Which inbox gets enquiries, and which email service sends mail? | contact@ansiomtech.com, any SMTP provider set in `.env` |
| 5 | Cloudinary or S3? | Settled on 25 December 2026: own storage, later Cloudflare R2 |

### Needed before Phase 4

| # | Question | If you say nothing |
|---|---|---|
| 6 | Is the **₹6–20 lakh** price range true and may it be public? | Removed; the price page explains cost factors only |
| 7 | Are AT-SM 3015 S, AT-SM 2530 S2 and AT-Cubo 625 5A real model names? Which machines are they? | Not used |
| 8 | Do you sell CO₂ lasers, marking lasers or textile machines? | The unsupported industries are dropped |
| 9 | Drop **Arabic**? | Dropped; English and Hindi only |
| 10 | Is the **wood** range on sale? If so, send models, specs and photos | Wood page says "Enquire for availability" and is hidden from Google |
| 11 | Do you hold an **ISO 9001** or **CE** certificate? | Both claims removed |
| 12 | Are the three **testimonials** real, with permission to publish? | Section hidden |
| 13 | Keep the Investor Relations page? | Redirected to About |
| 14 | Legal name and business type for the Privacy Policy and Terms? | `[LEGAL NAME]` placeholder; pages cannot launch |

## Content to supply

### Company
- [ ] Confirmed phone, WhatsApp number and founding year
- [ ] Full address with Gali number, map pin, business hours
- [ ] Which email addresses are live
- [ ] Privacy Policy and Terms reviewed by a lawyer, including India's data protection law
- [ ] Team, workshop and installation photos
- [ ] Real numbers for the counters (machines installed, cities served)
- [ ] Logo as SVG
- [ ] Social media links

### Machines
- [ ] Real data sheets for the 7 sculpture machines
- [ ] Correct specs for the 4-Axis **Single** Head Multipurpose (S1)
- [ ] Decisions on S2 to S12
- [ ] Correct photos for I1 to I8, at least 1600 px wide
- [ ] Wood range: models, specs, photos
- [ ] Any laser models besides ATL 3015
- [ ] Warranty terms per machine
- [ ] Videos of machines cutting
- [ ] CAD exports as `.glb`, under 5 MB
- [ ] Permission to use the laser PDF's factory photos (I9)

### Found while loading the data (Phase 2)
- [ ] Doubtful specs are stored but hidden from visitors. The admin panel counts them on the dashboard and marks them under **Machines**, tab **Specs** (S1, S6, S7, S9, S11, C10)
- [ ] 3 machines have no photo: Dual-Pillar Dual-Function CNC Lathe, Double Head Statue Making CNC, Single Head Carving and Lathe (3 Axis)
- [ ] Hindi category names and customer emails were written by us and need checking by a Hindi speaker

### Found while building the website (Phase 3)
- [ ] Hindi menu, form and page texts were written by us and need checking by a Hindi speaker
- [ ] The header logo is cut from a photo-type file on the live site. An SVG will be sharper
- [ ] Google Analytics 4 measurement ID (`G-…`). Until then no statistics are collected

### Written in Phase 4, please read
- [ ] The 6 articles were rewritten without the unsourced figures and unknown products (C7, C8, C9). Please check the advice
- [ ] 5 buying guides and their questions and answers
- [ ] 6 city pages. Only Jodhpur is open to Google. The others need real local facts: installs done there, travel time, who does service
- [ ] Service steps: do you really do all seven, everywhere in India? Who pays for travel and unloading?
- [ ] Distributor page: are these the partners you want?
- [ ] Privacy Policy and Terms are drafts for your lawyer. `LEGAL_NAME` must be set before launch
- [ ] Hindi: machine pages, guides, articles and legal pages still show English text

### 3D models
- [ ] Real CAD-based models as `.glb`: in metres, up to 5 MB, no Draco compression, with bed, gantry, spindle and controller as separate top-level objects
- [ ] Check the short part descriptions in the 3D view
- [ ] Try "View in your workshop" on a real Android phone and an iPhone once the site is online. It needs a public address
- [ ] Only 4 machines have a drawn model (2 double-head routers, bridge saw, laser). The rest show no 3D view until there is a real model

### Ready to enter in the admin panel (Phase 6)
- [ ] Delete the Cloudinary key that was sent in a chat. The website no longer needs it
- [ ] Resend account for sending email, see [the guide](docs/deployment/email-setup-guide.md)
- [ ] Email addresses and roles of the staff who should get a login
- [ ] Description (alt text) and confirmed rights for every photo, under **Files**

### Photos and product book (25 December 2026)
- [ ] Do you own all photos of the old website and of the product book? List: [image attribution](docs/image-attribution.md)
- [ ] Larger originals and real photos: [photo report](docs/qa/10-machine-image-audit.md) names them per machine
- [ ] Machines 4 and 5 show the same picture, and so do 10 and 12. Which one is right?
- [ ] The photo of the Dual-Pillar Dual-Function lathe carries the name TOPLAND and is no longer shown. Is there one of your own?
- [ ] The product book says "founded 2024". See question 2
- [ ] The product book shows Udyam and GST numbers. May they be public?
- [ ] The product book makes different promises about warranty and mentions ISO. Which are true? Nothing of this is shown
- [ ] Typing errors in the specs of the 3 KW fiber laser, such as "sourch: max phonics" and "cypcut system"

### Trust and articles
- [ ] 3 or more customer testimonials: name, business, city, machine, written permission
- [ ] Certificates, if any
- [ ] Sources for the blog figures, or approval to delete them (C7)
- [ ] Approval to remove the unlisted products from the blog (C8)
- [ ] Corrected advice on saw power (C9)
- [ ] Blog author name and short bio
- [ ] Real local facts for each city page
- [ ] 10 to 15 questions buyers ask, with your answers
- [ ] A Hindi speaker from your team to check technical terms

### Accounts (passwords never go in chat or in the repo)
- [ ] Netlify login, to export past enquiries before the switch
- [ ] Domain and DNS access
- [ ] AWS Amplify, Render, Neon, Cloudflare R2, Resend
- [ ] Google Analytics 4, Search Console, Business Profile
