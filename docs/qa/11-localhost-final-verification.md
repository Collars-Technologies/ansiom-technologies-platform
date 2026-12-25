# 11. The local copy after the work

25 December 2026, 18:35. API and website were built anew from the final code and restarted.

| Address | What |
|---|---|
| http://localhost:3010 | Website |
| http://localhost:3010/admin/login | Admin panel |
| http://localhost:8080 | API |
| http://localhost:8025 | Emails sent locally |

The Memorable Trip keeps port 3000. Both projects can run at the same time.

| Check | Result |
|---|---|
| Your data | 29 machines, 6 articles, 5 enquiries, 1 user: unchanged. 62 files |
| Table changes | 8 of 8 done |
| 61 public pages opened (home, machines, blog) | All fine, 330 pictures, none broken |
| Servers asked by these pages | Only this PC (website and API) |
| Admin panel with your account | Dashboard, machines, files, enquiries, blog and photos of a machine opened without errors. Nothing was changed |

Backups: The folder `Anisome-backups` in the user folder of this PC, before the work (`2026-12-25-before-media`) and after it (`2026-12-25-final`). They contain customer data and must stay private.

## Start again after switching off the PC

Nothing to do: everything starts after you sign in to Windows. To start it by hand:

```powershell
powershell -File scripts/start-ansiom.ps1
```
