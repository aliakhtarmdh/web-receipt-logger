# Design: Apple Pay capture and home screen install

## Overview

```
iPhone                                   Cloudflare (free)                 iPhone home-screen app
Wallet Transaction
  -> Shortcut automation
     append line to retry file
     POST /capture (write token) ----->  Worker + D1  <----- GET /pending (read token) -----  app pulls
     ok:true -> clear file                               <----- POST /ack  (read token) ------  after saving locally
```

The Entry log stays in the app's `localStorage`. The Inbox is a temporary holding place only. iOS keeps home-screen web app storage separate from Safari, so a Shortcut cannot write into the app directly. That is why an Inbox exists (ADR 0001).

## Components

### Worker (`worker/src/index.js`)
| Route | Token | Behavior |
|---|---|---|
| `POST /capture` | write | Body is NDJSON (one object per line, max 32 KB, 100 lines). Each valid line is inserted with `INSERT OR IGNORE`. Returns `{ok, accepted, duplicates, rejected}`. 507 if the table would exceed 1000 rows. |
| `GET /pending` | read | Up to 100 rows, oldest first, as `{id, merchant, amount, currency, card, timestamp}`. |
| `POST /ack` | read | `{ids:[int]}` (max 100). Deletes those rows. |
| `scheduled` | n/a | Daily 03:00 UTC: delete rows older than 30 days and old rate-limit buckets. |

- Auth: SHA-256 of both values, then `crypto.subtle.timingSafeEqual`. Failed attempts increment a per-client, per-minute counter in `auth_failures_ip`. The client key is a SHA-256 of `WRITE_TOKEN|ip` (from `CF-Connecting-IP`, IPv6 reduced to /64). At 20, that client is refused for the rest of the minute. A global lockout was rejected because anyone who knows the public URL could keep the owner locked out.
- Currency: explicit `currency` field, else detected from the amount text (`RM` -> MYR, 3-letter code, bare symbol -> `XXX`), else MYR.
- Config: `ALLOWED_ORIGIN` var, `WRITE_TOKEN` and `READ_TOKEN` secrets, `DB` D1 binding.

### D1 schema (`worker/schema.sql`)
- `captures(id, merchant, amount_cents, currency, card, ts, created_at, UNIQUE(merchant, amount_cents, ts))`
- `auth_failures_ip(ip_key, bucket, count, PRIMARY KEY(ip_key, bucket))`. The old global `auth_failures` table is dropped by `schema.sql`.

D1 was chosen over KV for strong consistency, which makes the unique constraint reliable for dedupe.

### App (`index.html`)
- Storage keys: `r2e.sync.v1` (URL, read token), `r2e.inbox.v1` (Pending Entries), `r2e.seen.v1` (last 300 confirmed or dismissed keys), `r2e.merchantcat.v1`.
- Pending Entry: `{key, merchant, amount, currency, card, timestamp, category}`. `key = merchant|amount|timestamp`.
- Pull sequence: fetch `/pending`, validate each item, skip keys in `seen` or `inbox`, save inbox, render, then POST `/ack`. Auto pulls are throttled to one per 15 seconds. Manual refresh is not.
- UI: `#inboxCard` at the top of `#sec-log`, a badge on the Board tab, and a settings `<details>` at the bottom.
- Dates for confirmed entries use local time (`localIso`), not UTC.
- CSP meta tag: `connect-src 'self' https://*.workers.dev`. Inline script stays allowed because the app is one file, so injection protection relies on `textContent`. Narrow to the exact Worker origin after deploy.

### PWA
- `manifest.webmanifest` (standalone, theme `#8b2fc9`), `icons/` (180, 192, 512 px), `sw.js` (network-first for same-origin GETs, cache `r2e-shell-v1`).

### iOS Shortcuts (documented in `docs/shortcut-setup.md`)
- Automation trigger: Transaction, Run Immediately. Builds one JSON line, appends it to `receipt-queue.txt`, then runs "Flush receipts".
- Flush receipts: send the file, clear it only when `ok` is true.
- Daily 9 PM automation also runs Flush receipts.

## Error handling
- Offline Shortcut: the action fails, the file stays, the next run resends. Duplicates are harmless.
- App cannot reach the Inbox: items stay in the Inbox. A toast appears only for manual refresh.
- Local save fails: no `/ack`, so nothing is lost.
- Bad line in the retry file: dropped and counted, so it cannot block the rest.

## Known limitations
- Two payments within seconds can lose one (a flush can clear the file after another run appended).
- Shortcuts has no error handling, so failure notifications are not guaranteed.
- The exact format of Transaction variables (especially `Amount`) must be checked once on the device.
- The write token sits inside the Shortcut. It can only add items.

## Testing approach
- No test framework exists. Verified so far: the app loads without script errors in headless Edge.
- Manual checks after deploy: curl-style requests from `docs/worker-setup.md` (write token rejected on `/pending`, read token rejected on `/capture`, duplicate ignored, bad token rate limit), then one real Apple Pay payment end to end.
