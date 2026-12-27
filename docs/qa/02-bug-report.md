# 2. Bugs found

P0 = loss of data or a security hole. P1 = an important function fails. P2 = a clear fault with a way around it, or a problem on the planned hosting. P3 = small.

| Priority | Found | Fixed | Open |
|---|---|---|---|
| P0 | 0 | 0 | 0 |
| P1 | 3 | 3 | 0 |
| P2 | 13 | 13 | 0 |
| P3 | 14 | 13 | 1 |

B-20 to B-30 were found on 25 December, and all but B-30 were fixed, while photos, storage and email were rebuilt.

## P1

**B-01. Blog articles could not be saved in the admin panel.** Every new or edited article was refused with "Bad Request".
Cause: the server insisted on a field (reading time) that the panel never sends, because the server works it out itself. The API tests sent the field and so missed the fault.

**B-02. The quote form gave up after 20 seconds.** On a free server that sleeps, waking up takes longer. The visitor saw an error although nothing was wrong.
Cause: the time limit was made for a server that is always awake.

**B-20. Photos could not be uploaded.** The storage key had no permission, and 48 files still came from the old website.
Cause: file storage depended on two outside services. The project now has its own storage.

## P2

| Nr. | What happened | Cause |
|---|---|---|
| B-03 | After a machine got a new web address, the old address answered 404 for up to an hour | The website was not told that the list of forwarded addresses had changed |
| B-04 | After an edit, a visitor could get an error page while the API was asleep | Changed pages were cleared and only rebuilt on the next visit |
| B-05 | On slow phones, text typed into the machine search early was shown but did not filter | The script did not read what was typed before it was ready |
| B-06 | From 101 machines or articles on, the rest would have been missing on the website | Only the first 100 were read |
| B-07 | Behind Cloudflare all visitors would have shared one limit of 5 enquiries in 10 minutes | The address of the proxy was counted, not that of the visitor |
| B-08 | The API needed 5 minutes to wake up at Render Free size | Java loaded and checked every class anew |
| B-18 | After two quick edits, visitors could keep the older page for up to an hour. In a test made for this, 9 of 60 times | A page that was being drawn during the second edit was stored as if it were new. The new rebuilding (B-04) made this more likely |
| B-09 | The container would have been reported as broken on Render | The health check used a fixed port |
| B-21 | A replaced main photo moved to second place on the machine page | The list of photos was sorted by number, not by "main photo first" |
| B-22 | Letters typed in the first moments could be shown in the machine search without filtering. In a test made for this, 4 times in the first 15 tries | React takes over a page in steps and can miss a letter in between. The first fix (B-05) did not cover this. Now the browser itself reports each letter: 0 of 100 |
| B-23 | A changed photo description did not reach the website | That edit did not tell the website to refresh |
| B-24 | A seventh machine marked for the home page was silently left out | The home page read only six. Now it is twelve, and the panel says so |
| B-28 | Signing in could fail with "Someone else changed this record" when the same person signed in twice at the same moment after a wrong password | Both sign-ins wrote the same record. A new test failed before the fix (3 of 4 refused) and passes now |

## P3

| Nr. | What happened | State |
|---|---|---|
| B-10 | Machine list scrolled the whole page sideways at 768 to 1024 px, and its buttons were stacked | Fixed |
| B-11 | Files page was wider than the screen up to 390 px | Fixed |
| B-12 | "Photos and files" of a machine was 4 px too wide at 320 px | Fixed |
| B-13 | The field "Short line under the name" is not shown under the name. Only the search uses it | Label corrected |
| B-14 | After an answer "not signed in", the panel kept a connection open until the time limit | Fixed |
| B-15 | Changes to staff accounts made the website refresh for nothing | Fixed |
| B-16 | Two protective headers were missing, and a public build accepted addresses without https | Fixed |
| B-19 | The numbers on the 3D model lay on top of each other in one corner until the first picture was drawn | Fixed |
| B-17 | Choice lists in the panel, such as machines for an article, showed at most 100 entries | Fixed. Tested with more than 100 machines and files |
| B-25 | A refused upload only said "The server answered 400" | Fixed. The reason is shown |
| B-26 | Building the website could fail while the API was waking up | Fixed. The build waits longer |
| B-29 | "Photos and files" of a machine was 39 px too wide at 320 px when a file had a long name | Fixed |
| B-27 | The sharing script could show another project's website, because it asked for "localhost" | Fixed |
| B-30 | Reloading an admin page within a fraction of a second after another reload can ask for a new sign-in. Nothing saved is lost | **Open, on purpose.** Each renewal key works only once. Allowing it twice would help a thief too |
| B-31 | The website shared port 3000 with another project on this PC, which then showed up instead | Fixed. This project has its own port, 3010 |
| B-32 | After a PC restart nothing started, because Windows had reserved port 1025 of the local mail catcher | Fixed. That port is no longer needed |
| B-33 | A machine could be archived but never deleted, although the plan says the main administrator may | Fixed. "Delete for ever" on archived machines |
| B-34 | The panel asked for an "SEO title", but the field is called "Title for Google". It also did not say what the summary is for | Fixed |
| B-35 | The file library asked the database twice per photo. With Neon far away one page took 7 to 8 seconds | Fixed. Two questions per page, 1 second |
| B-36 | A JPG that was cut off in the middle was accepted and would have shown half grey | Fixed. It is refused with a clear message |
| B-37 | The health check asked the database every 15 seconds, so Neon could never sleep and its free hours would run out | Fixed. The health check only asks whether the program runs |
| B-38 | After a photo change on a published machine there was no visible way to save. "Copy" looked like one and made three public duplicates | Fixed. One "Save changes" button that is always visible. A duplicate needs a confirmation and starts as a draft |
| B-39 | Texts typed in one tab of the editor were lost when another tab was opened | Fixed. All tabs stay loaded and are saved together |
| B-40 | On Cloudflare no public page was stored. Every visit was drawn anew and asked the API | Fixed. The pages no longer read the request, so they can be stored |
| B-41 | B-18 on Cloudflare: a page drawn during an edit was stored with the old content, for up to an hour | Fixed. The API clears twice |
| B-42 | A failed refresh of the website was never repeated, and nobody was told | Fixed. Three more tries, and an honest status in the editor |
| B-43 | A tap on "Send" before the page had started lost the enquiry and put name and phone into the address bar. The admin sign-in had the same fault | Fixed. The buttons wait until the page is ready |
| B-44 | On Cloudflare every phone loaded the largest file of each photo | Fixed. Own picture component with the stored sizes |
| B-45 | Opening the phone menu loaded about 40 pages ahead and could block the phone for 0.4 seconds | Fixed. Links in menus are not loaded ahead |
| B-46 | The 3D drawing was tied to the web address, so a new address lost it | Fixed. It is stored with the machine (V9) |
| B-47 | A published machine without a main photo showed none on cards, although it had others | Fixed. The first of the others stands in |
| B-48 | On a phone, the machine editor became wider than the screen as soon as something was typed, and the save bar slid out of view | Fixed. The hidden mark for unsaved changes stays inside the row of tabs. A test measures the width |
| B-49 | A page or an API answer that began before an edit and finished after both clearings was kept, with the old content, for up to an hour | Fixed. Since B-54 the website's own page store does it (`frontend/page-cache/store.ts`). `node tests/page-cache.mjs` proves it |
| B-50 | Fault in Cloudflare's page store 1.2.1: a page still being written could overwrite the mark "cleared". Later clearings then skipped it, so it stayed old for up to an hour | Fixed. Since B-54 this store is no longer used |
| B-51 | On a slow phone, a tap on the menu, a filter or a photo in the first seconds did nothing | Fixed. The page remembers the tap. Each part (menu, filters, photos, 3D view) does its own tap as soon as it has started |
| B-52 | A button that had just become ready was pale for a moment, with too little contrast | Fixed. Its opacity changes at once |
| B-53 | Found live: emptying the stored pages took more than 10 seconds, so the API gave up and started again, up to four times | Fixed. Since B-54 clearing is one small write. The API stops drawing pages when a newer edit arrives |
| B-54 | Found live: after some edits on one day, English pages stayed old, Hindi pages were drawn at every visit, and the panel said "Website sync delayed". Cloudflare's page store had used up the 100,000 database rows a day of the free plan, and then refused every call | Fixed. An own page store in R2 needs one small file for an edit, and no database. An edit draws only the pages that show it. If the storage fails, pages are drawn afresh |

## Looked at and not a bug

- "Menu loses the focus in Safari." Safari's Tab key jumps over links by default.
- "View in your workshop" is missing on the imitated iPhone, because it is not a real one.
- Bars that cover text while scrolling in the admin panel are meant to stay on top.
