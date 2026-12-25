# Email

The API sends three kinds: a new enquiry to the sales team, a confirmation to the customer, and password resets. **Tested on this PC** with a mail catcher and an imitation of Resend. No real email was sent.

## Choose the way

| `EMAIL_PROVIDER` | For | Note |
|---|---|---|
| `local` | This PC | Everything lands at http://localhost:8025 |
| `resend` | Render Free | Uses https. Render Free blocks mail server ports ([Render](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports)) |
| `smtp` | A paid server | Your Hostinger mailbox or another mail server |

## Resend

Free: 100 emails a day, 3,000 a month, one address counts as one email ([Resend](https://resend.com/docs/knowledge-base/account-quotas-and-limits)). Each enquiry needs one or two.

1. Create an account and add a **subdomain** such as `send.ansiomtech.com`. Your mailbox at Hostinger stays as it is.
2. Resend shows three or four DNS records (DKIM, SPF, MX for the subdomain). Add exactly these. **Do not change or delete the MX and SPF records of `ansiomtech.com` itself**, or your mailbox stops receiving.
3. If there is no DMARC record yet, add `_dmarc` with `v=DMARC1; p=none; rua=mailto:<your address>`. Make it stricter after a few weeks.
4. Create a key that may only send, for this domain only.
5. Set:

```
EMAIL_PROVIDER=resend
EMAIL_FROM=enquiries@send.ansiomtech.com
RESEND_API_KEY=
```

New enquiries go to the sales inbox of the admin settings. `ENQUIRY_NOTIFICATION_EMAIL` replaces it if set. Replies to such an email go to the customer.

## What happens when sending fails

- The enquiry and its emails are stored together first, so an enquiry is never lost.
- Failed emails are tried 10 times over about 17 hours, with longer and longer pauses.
- While the free API sleeps, it does not try. It continues when it wakes up.
- A repeated attempt carries the same number, so Resend does not send twice within 24 hours.
- Admin panel: every enquiry shows its emails, the state, the last error and a **Send again** button.

## Check before launch

- [ ] Send one enquiry with your own address. Both emails arrive, not in the spam folder
- [ ] In Gmail, "Show original" says PASS for SPF, DKIM and DMARC
- [ ] Your normal mailbox still sends and receives
- [ ] Password reset arrives
