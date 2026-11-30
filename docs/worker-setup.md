# Deploy the Inbox (Cloudflare Worker + D1, free plan)

The Inbox receives Apple Pay payments from iOS Shortcuts and holds them until the app pulls them.
It needs a free Cloudflare account (no card). Code is in `worker/`. It is deployed separately from GitHub Pages.

## Prerequisites
- Node.js 18+ (`node --version`). Install from https://nodejs.org if missing.
- A Cloudflare account. `npx wrangler login` opens the browser to authorize.

## Steps (run in the `worker/` folder)

```powershell
cd worker
npx wrangler login

# 1. Create the database, then copy the printed database_id into wrangler.toml
npx wrangler d1 create receipt-inbox

# 2. Create the tables
npx wrangler d1 execute receipt-inbox --remote --file=schema.sql

# 3. Set your Pages origin in wrangler.toml (ALLOWED_ORIGIN), e.g. https://USER.github.io

# 4. Make two different random tokens (run twice, keep both)
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })

# 5. Store them as secrets (paste when prompted). Never put them in a file in this repo.
npx wrangler secret put WRITE_TOKEN   # goes in the iOS Shortcut only
npx wrangler secret put READ_TOKEN    # goes in the web app only

# 6. Deploy. The output shows the URL: https://receipt-inbox.<your-subdomain>.workers.dev
npx wrangler deploy
```

After deploying, change `https://*.workers.dev` in the Content-Security-Policy meta tag in `index.html` to your exact Worker origin.

## Check it works

```powershell
$u = "https://receipt-inbox.<your-subdomain>.workers.dev"
# Capture (write token)
Invoke-RestMethod -Method Post -Uri "$u/capture" -Headers @{Authorization="Bearer <WRITE_TOKEN>"} -ContentType "text/plain" `
  -Body '{"merchant":"Test Cafe","amount":"RM12.50","card":"Visa 1234","timestamp":"2025-01-01T10:00:00Z"}'
# Read (read token). The write token must be rejected here.
Invoke-RestMethod -Uri "$u/pending" -Headers @{Authorization="Bearer <READ_TOKEN>"}
```

## API
| Route | Token | Purpose |
|---|---|---|
| `POST /capture` | write | Body: one JSON object per line (`merchant`, `amount`, optional `card`, `currency`, `timestamp`). Returns `{ok, accepted, duplicates, rejected}`: new rows stored, repeats ignored, invalid lines dropped. |
| `GET /pending` | read | Up to 100 stored items. |
| `POST /ack` | read | Body `{"ids":[...]}`. Deletes items the app has saved. |

Behavior:
- Duplicates (same merchant, amount and timestamp) are ignored but reported as success, so resending is safe.
- `amount` may be text like `RM12.50`. Currency is read from it. A bare symbol such as `$5.00` is stored as `XXX` (unknown) and the app asks you for the RM amount.
- Unpulled items expire after 30 days. At most 1000 items are held. Wrong tokens are rate limited per client IP (IPv6 grouped by /64): after 20 failures in a minute, that IP gets 401 for the rest of the minute. Other IPs, such as your phone, are not affected. IPs are stored only as a keyed hash.

## Security notes
- Two tokens: a leaked Shortcut (write) token cannot read your data.
- Tokens are compared in constant time and only accepted in the `Authorization` header.
- CORS is only enabled on `/pending` and `/ack`, only for `ALLOWED_ORIGIN`.
- To rotate a token: run `npx wrangler secret put` again, then update the Shortcut or the app.
- Rejected requests still count toward the free plan's 100,000 requests/day, which is far above normal use.
