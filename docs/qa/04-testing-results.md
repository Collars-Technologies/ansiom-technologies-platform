# 4. Test results

> **Update, 25 December 2026:** all tests ran again on the final code, see [report 14](14-final-regression-results.md). The text below describes the state of 24 December.

All tests ran on this PC against throwaway copies in Docker with test data. No real email, no live database. Contacts with live services during the audit are listed in [report 1](01-project-audit.md).

## Numbers

### Before the fixes

| Part | Passed | Failed | Skipped |
|---|---|---|---|
| Server | 80 | 0 | 0 |
| Website units | 44 | 0 | 0 |
| Admin panel in the browser | 103 | 4 | 3 |
| Public website in the browser | 93 | 3 | 0 |

### Last full run (24 December)

| Part | Run | Passed | Failed | Skipped |
|---|---|---|---|---|
| Server, with real PostgreSQL | 81 | 81 | 0 | 0 |
| Website units | 47 | 47 | 0 | 0 |
| Whole system, first time | 21 | 21 | 0 | 0 |
| Whole system, second time | 21 | 21 | 0 | 0 |
| Browsers, phones, admin panel, widths, search engine checks | 467 | 459 | 3 | 5 |
| Code style and types | | clean | | |

The second whole-system run took 3.9 hours by the clock, most likely because the PC went to sleep in between.

### The 3 failures and what followed

| Test | Cause | After the fix |
|---|---|---|
| Machine page at 16 widths, English and Hindi | Real fault B-19: the numbers on the 3D model lay on top of each other until the first picture was drawn | A first fix was not enough (4 of 6 repeats failed). After the second fix 30 of 30 passed, together with other 3D tests in Chrome |
| 3D machine on the home page in Firefox | Too slow for the limit of 20 seconds while four browsers draw 3D without a graphics card. The recording shows that it did start. The drawing stays until then | Alone: 6 of 6 passed. With four browsers at once: 2 of 3 |

After the second fix all 3D tests ran once more in all browsers: 33 passed, 3 skipped (the new test does not apply to phones), with two browsers at a time.

**The full browser run of 467 tests was not repeated after this last fix.** It only touches the 3D view (`viewer/scene.tsx`), so the 3D and width tests of that page were repeated instead. The Firefox test can still fail on a busy PC.

### The 5 skipped

- "Without storage keys, an upload explains what is missing", twice: this copy has a stand-in storage. Run separately on a copy without keys: 2 of 2 passed.
- Phone menu of the panel on a computer: there is none.
- Order of divisions, and contact details, on the phone size: they change shared data, so they run once, on the desktop size.

## Coverage

| | |
|---|---|
| Browsers | Chrome, Firefox, Safari engine (WebKit) |
| Phones, imitated | iPhone 15, Pixel 7, 360 x 740 |
| Widths | 320, 360, 375, 390, 412, 480, 768, 820, 1024, 1152, 1280, 1366, 1440, 1536, 1920, 2560 |
| Pages at every width | 26 public, 20 admin |
| Roles | SUPER_ADMIN, SALES, CONTENT |

## Workflows that passed at least twice

- Enquiry from the form to the database, both emails and the panel, also while the server wakes up for 45 seconds
- Machine: create, edit, publish, new address with forwarding, delete
- Article, FAQ, testimonial and banner: visible only while published
- Photos and brochure: upload, order, replace, still there after a restart. Wrong, empty, too large and disguised files are refused
- Lost database, lost storage, cut connections, empty catalogue
- Quick edits one after the other
- Sign-in, roles, enquiry handling and export in the panel

## Could not be tested

- Real Cloudinary uploads (the key may not upload). A stand-in storage was used
- Real email delivery. A mail catcher was used
- Real phones, Safari on a Mac or iPhone, and "View in your workshop"
- Neon, Render, Cloudflare and Vercel themselves
- Google's rich result test, and a screen reader used by a person

## Run it again

Docker Desktop must be running. In the folder `backend`:

```powershell
mvn verify
```

In the folder `frontend`:

```powershell
npm test
```

```powershell
npm run test:full
```

```powershell
npm run test:browsers
```

A failed test leaves a picture and a recording in `frontend/test-results`.

## Pictures

39 pictures of 13 pages at phone, tablet and desktop size are in [screenshots](screenshots). The names in the enquiry list are invented.
