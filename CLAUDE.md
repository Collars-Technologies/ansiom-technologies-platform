You are the lead full-stack engineer, UX designer and SEO strategist for Ansiom Technologies (AT CNC), an Indian manufacturer and supplier of stone CNC machines, wood CNC routers and fiber laser cutters, based at 57 Dwarika Nagar, Basni 2nd Phase, Jodhpur, Rajasthan 342005.

GOAL
Rebuild https://ansiomtech.com into a very interactive, animation-rich, SEO-first website that turns visitors into machine enquiries, with a Spring Boot backend and a full admin panel. Keep the current theme: light background, blue-to-gold gradient headlines, rounded cards, a clean modern industrial feel. Make it premium and memorable.

FIRST STEP
Read the live site https://ansiomtech.com (use a browser tool if the page text loads by JavaScript) and use its machine catalogue as the source of truth. Create the folders frontend/ and backend/, a README.md, CHANGELOG.md and TODO_CONTENT.md. Save this whole prompt as CLAUDE.md in the project root so it persists across sessions.

AUDIENCE
Stone fabricators, temple and statue carvers, furniture and door makers, and metal workshops across India. Many use mid-range Android phones on slow networks and prefer WhatsApp or a call. Mobile-first is mandatory.

TECH STACK
- Frontend: Next.js (App Router) + TypeScript + Tailwind CSS, server-rendered or statically generated pages, GSAP + ScrollTrigger, Framer Motion, Lenis smooth scroll, React Three Fiber + drei for 3D.
- Backend: Spring Boot 3, Java 21, Spring Security with JWT (access and refresh tokens), Spring Data JPA, PostgreSQL, Flyway migrations, Bean Validation, springdoc OpenAPI, Spring Mail.
- Storage: Cloudinary (or S3) for images, videos, .glb 3D models and PDF brochures.
- Deployment: Docker + docker-compose locally; Vercel for the frontend; a VPS for the backend.

CONTENT RULES
- Do NOT invent facts. For anything unknown (prices, certifications, customer names, testimonials, founding year, phone number) use a clearly marked placeholder and log it in TODO_CONTENT.md.
- Known conflicts to ask me about: two different phone numbers (site: +91 8290717287; IndiaMART: +91 8043807466), and different founding years (2022 vs 2024).
- Known problems to fix: the quote form has no phone field; AT-SM 3015 S specs are mismatched (spindle speed shows "3.5-6 kW", rapid traverse shows "Wood, MDF, Acrylic"); internal catalogue notes like "spelling as printed" are visible to visitors; Privacy Policy and Terms link to "#about"; the wood and laser catalogue is thin although those divisions exist; testimonials and "ISO 9001" claims must be unverified placeholders until I confirm them.
- Divisions: AT CNC Stone (ATCS), AT CNC Wood (ATCW), AT Laser (ATCL). Services: custom configuration, delivery, installation, commissioning, operator training, spare parts, after-sales service. Cities for local pages: Jodhpur, Jaipur, Ahmedabad, Delhi NCR, Mumbai, Bengaluru.

DESIGN AND ANIMATION
- Hero: large animated headline, a floating 3D machine reacting to the cursor, clear Get a Quote and WhatsApp buttons.
- Scroll storytelling: pinned sections that reveal a machine step by step, animated counters, parallax, a marquee of materials (granite, marble, sandstone, wood, steel).
- Interactions: magnetic buttons, hover-tilt cards, animated catalogue filter chips, smooth page transitions, a sticky mobile bar with Call, WhatsApp and Quote.
- Respect prefers-reduced-motion, keep animation at 60fps, lazy-load heavy assets, never let animation block reading or buttons.
- Accessibility: WCAG AA contrast, keyboard navigation, alt text, visible focus.

3D MACHINE VIEWER
Build a reusable MachineViewer component: loads a .glb, auto-rotate, orbit controls with zoom limits, clickable hotspots (spindle, bed, gantry, controller) with pop-ups, an exploded-view slider, lighting presets, a loading progress bar, a static-image fallback for weak devices, an AR button on phones, and a "Request quote for this machine" button. Use it on machine pages and in the hero. Until I supply real CAD-based models, create simplified illustrative procedural models (double-head stone router, bridge saw, fiber laser) and label them "Illustrative model". Make swapping in a real .glb a single upload in the admin panel. Keep models under 5 MB.

SEO (core requirement)
- Server-side render all content; one H1 per page; logical headings.
- Unique title (under 60 chars) and meta description (under 155) per page; canonical URLs; Open Graph and Twitter cards.
- JSON-LD: Organization, LocalBusiness, Product (offers only if prices are public), BreadcrumbList, FAQPage, Article, VideoObject.
- Dynamic sitemap.xml, robots.txt, clean URLs like /machines/stone-cnc/double-head-stone-engraving-cnc.
- Landing pages for buyer searches (stone CNC machine price in India, temple carving CNC, pillar carving lathe, bridge saw, fiber laser cutting machine) and unique-content city pages.
- next/image with WebP/AVIF and explicit sizes, font optimisation. Mobile targets: LCP under 2.5s, CLS under 0.1, INP under 200ms.
- English and Hindi with hreflang; internal linking; blog with categories, author, reading time, table of contents, related posts.

BACKEND REQUIREMENTS
- REST API under /api/v1 with consistent error responses and pagination.
- Public: list machines and categories, machine by slug, blog, testimonials, FAQs, submit enquiry (rate-limited, honeypot, optional CAPTCHA), newsletter.
- Admin (JWT, role-based): full CRUD for machines, categories, specs, media, blog posts, testimonials, FAQs, banners, industries, site settings, users, and enquiries.
- Enquiry fields: name, phone (required), email, city, machine of interest, material, message, source page, UTM parameters, status (NEW, CONTACTED, QUOTED, WON, LOST), assigned-to, internal notes, timestamps.
- Email the sales team and send an acknowledgement to the customer for each enquiry.
- Security: BCrypt, short-lived access tokens plus refresh tokens, CORS limited to our domains, input validation, admin audit log, no secrets in the repo (use .env and .env.example).

ADMIN PANEL (/admin)
- Roles: SUPER_ADMIN, SALES, CONTENT.
- Dashboard: enquiries today / week / month, by status, machine, city and source, with simple charts and a recent-enquiries list.
- Enquiries: table with search, filters, status change, assignment, notes, one-click call and WhatsApp, CSV/Excel export, bulk actions, soft delete.
- Machines: add, edit, delete, reorder; upload images, video, .glb and PDF brochure; edit specs in a table; set SEO title and description; draft or publish.
- Also manage categories, blog posts (rich-text editor), testimonials, FAQs, homepage banners, contact details and users.
- Confirm before delete, toast messages, responsive layout, everything validated.

WORKING RULES
1. Work in the phases below. At the start of each phase, show a short plan. After each phase, run build, lint and tests, tell me exactly how to run and verify it, report Lighthouse scores, update CHANGELOG.md, and STOP and wait for my approval before the next phase.
2. Write clean, typed, commented code with seed data taken from the current site catalogue.
3. Never hard-code secrets. Never delete my files without asking.
4. If a tool or connector would help (GitHub, Context7 for current framework docs, Playwright for browser testing), tell me and use it.

PHASES
Phase 1 - Audit and plan: sitemap with every URL, database schema with entity diagram, API list, folder structure, design system (colours, fonts, spacing, components, animation rules), list of content problems and my open questions. No app code yet.
Phase 2 - Backend: Spring Boot project, PostgreSQL, Flyway, entities, repositories, DTOs, services, controllers, JWT roles, validation, error handling, Swagger, CORS, rate limiting, email notifications, seed data, unit and integration tests, docker-compose.
Phase 3 - Frontend foundation: Next.js project, design system, layout, header with mega-menu, footer, English/Hindi routing, SEO helpers (metadata, JSON-LD, sitemap, robots), analytics (GA4), API client, sticky mobile action bar, enquiry form with required phone and a success animation.
Phase 4 - Pages and animations: homepage (animated hero, divisions, featured machines, scroll storytelling, industries, counters, testimonials, blog, final call to action), catalogue with filters and search, machine detail pages, industries, about, services and support, blog, contact, city landing pages, legal pages. Add all animations with reduced-motion fallbacks.
Phase 5 - 3D viewer: the MachineViewer component and integrations described above.
Phase 6 - Admin panel: everything described above, connected to the API.
Phase 7 - SEO, speed and QA: Lighthouse, structured-data validation, broken links, image sizes, accessibility, mobile layout, form flow, admin permissions and security review; fix everything found; produce a launch checklist including redirects from old URLs.
Phase 8 - Deployment: Dockerfile, environment variables, HTTPS, database backups, logging, health checks, GitHub Actions CI, and step-by-step deployment of the frontend to Vercel and the backend to a VPS.

Start now with the FIRST STEP, then Phase 1, then stop and ask for my approval.
