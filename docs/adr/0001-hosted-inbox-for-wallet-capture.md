# Hosted Inbox for Wallet capture

An iOS Shortcut cannot write into the home-screen app's `localStorage`, because iOS keeps home-screen web apps and Safari in separate storage. We added a small hosted Inbox (Cloudflare Worker with D1, free plan) that Shortcuts POST Wallet Transactions to. The app pulls them as Pending Entries and the Inbox deletes them after an acknowledged pull. The Entry log itself stays in `localStorage`.

## Considered Options

- **No backend**: the Shortcut hands data to the app by clipboard or share sheet. Rejected as manual and fragile.
- **Cloudflare KV**: rejected because it is eventually consistent, which weakens duplicate detection. D1 gives a unique constraint on merchant, amount and timestamp.

## Consequences

- The old promise that data never leaves the device now has an exception: Wallet Transactions pass through the Inbox until pulled. Entries that are confirmed stay local only.
- The repo is no longer static-only. Worker code lives in `worker/` and is deployed separately from GitHub Pages. Secrets live only in Cloudflare.
- The solution must stay on the Cloudflare free plan. It has caps (100,000 Worker requests per day, 5 million D1 rows read and 100,000 rows written per day, 5 GB storage), but expected use is a few dozen requests a day. Hitting a cap returns errors, not charges, and the Shortcut retry file resends failed captures.
- Cloudflare Tunnel to a home server was rejected. It has no request cap, but needs an always-on machine and a domain name.
