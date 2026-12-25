# 14. Final test results

25 December 2026, on the final code, one run after the other. Throwaway copies in Docker, test data only. No other computer could be reached, and no real email was sent.

| Part | Passed | Failed | Skipped |
|---|---|---|---|
| Server, with real PostgreSQL and a real S3 server | 111 | 0 | 0 |
| Website units | 47 | 0 | 0 |
| Whole system | 25 | 0 | 0 |
| Chrome, Firefox, Safari engine, iPhone, Android, admin panel, 16 widths, search engines | 465 | 0 | 6 |
| Types, code style, production build | clean | | |

The 465 include 13 that only take pictures and check nothing. The time limits of the browser tests were not raised.

## The 6 skipped

- 3D numbers while scrolling, on three phone sizes: this check is for the computer layout.
- Order of divisions and contact details, on the phone size: they change shared data and run once, on the computer size.
- Phone menu of the panel, on a computer: there is none.

## The run before that

It had 450 passed, 2 failed and 19 skipped. Both failures were real faults, B-28 (sign-in) and B-29 (long file name). They were fixed, and then **everything** ran again.

One earlier run was stopped, because it opened another project's website at `localhost:3000`. The tests now always choose this project's website.

## Earlier faults, checked again

| Fault | Result |
|---|---|
| Numbers on the 3D model lie on each other | Passed at all widths |
| 3D in Firefox starts late | Passed, with four browsers at once |
| Blog articles cannot be saved | Passed |
| Quote form gives up while the server wakes up | Passed with 45 seconds |
| Home page shows an old version | Passed after quick edits and photo changes |
| Lists stop at 100 | Passed with more than 100 |

## Speed (Lighthouse 13.9, phone, slow network)

Three rounds each, processor slowed two times instead of the usual four, because this PC was slow (about 610 points in Lighthouse's own test, a normal one has 1,500 or more). Middle values:

| Page | Performance | Largest paint | Blocking time | Layout shift | Size |
|---|---|---|---|---|---|
| Home | 94 | 1.0 s | 286 ms | 0 | 361 KB |
| Hindi home | 91 | 1.3 s | 375 ms | 0 | 504 KB |
| All machines | 89 | 0.9 s | 430 ms | 0 | 557 KB |
| Machine page | 95 | 1.7 s | 249 ms | 0 | 517 KB |
| Quote | 97 | 0.9 s | 193 ms | 0 | 351 KB |

The lowest single value was 77 (Hindi home, first round). Accessibility and best practices: 100 every time. SEO shows 69 on purpose, because test copies tell Google to stay away.

Compared with 24 December, the machine list fell from 99 to 89 and the home page from 97 to 94. The PC was slower this time, and there are more pictures now. I did not separate the two causes. Measure again online.

## Not tested, because it needs real accounts or devices

Real R2, Neon, Resend, Render and Amplify. Real phones, "View in your workshop", and a screen reader used by a person.

## Repeat

```powershell
cd backend; mvn verify
```

```powershell
npm --prefix frontend run test:full
```

```powershell
npm --prefix frontend run test:browsers
```
