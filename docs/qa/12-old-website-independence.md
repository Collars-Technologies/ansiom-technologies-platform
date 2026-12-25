# 12. Independence from the old website

**Result: the new website needs nothing from ansiomtech.com any more.** The old site can be switched off without losing a picture or PDF.

## Before and now

| | Before | Now |
|---|---|---|
| Files loaded from the old website | 48 | 0 |
| Files in own storage | 0 | 62 (48 old, 14 from the product book), 184 with the smaller sizes |
| Cloudinary | needed for uploads | removed from the code |

The state of each of the 48 files is in the [inventory](../media-inventory.md): **48 of 48 are there, checksums match, none is missing.** The untouched originals are in the private backup.

## Proof

| Test | Result |
|---|---|
| The whole-system tests run in containers where ansiomtech.com, www, api and Cloudinary lead nowhere | 25 of 25 passed |
| The browser tests refuse every address outside this PC. One test opens the main pages and fails if anything asks another server | Passed |
| All pictures of the machine list, one by one | 23 of 23 loaded, all from own storage |
| Search in the code and in a full export of the database | Only the places below |

## Places where the name still appears, on purpose

| Where | Why |
|---|---|
| Table `media_legacy` (48 rows) | History: old address, size and checksum. Nothing reads it for visitors |
| `V4__seed.sql`, `V7__own_media_storage.sql` | Files of the database history. They must not be edited after they ran. V7 replaces the old addresses |
| `contact@ansiomtech.com` | Your mailbox |
| `https://ansiomtech.com/problems/...` | A name for error types. Nobody opens it |
| `HtmlCleaner.java` | A base address for checking links in articles. Nothing is loaded |
| Tests | Examples, and the check that the old address does not appear |

The old website was not contacted for this work. The files came from the copies made earlier.
