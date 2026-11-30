# Implementation Plan: Apple Pay capture and home screen install

- [x] 1. Domain language and decisions
  - Glossary (`GLOSSARY.md`) and ADR 0001.
  - _Requirements: 5.3_

- [x] 2. Inbox Worker
  - [x] 2.1 D1 schema, `wrangler.toml`, `.gitignore`
  - [x] 2.2 `/capture` with NDJSON parsing, validation, currency detection, dedupe
  - [x] 2.3 `/pending` and `/ack`
  - [x] 2.4 Two-token constant-time auth, failed-attempt rate limit, CORS on read routes only
  - [x] 2.5 Daily cron expiry
  - _Requirements: 2.6, 2.7, 2.8, 4.1-4.7, 5.1, 5.2_

- [x] 3. App: Pending Entries
  - [x] 3.1 Inbox card, Board tab badge, settings section
  - [x] 3.2 Pull on open, foreground and refresh. Save before acknowledging
  - [x] 3.3 Add to log, dismiss, seen list, merchant-to-category memory
  - [x] 3.4 Foreign currency flag with manual RM amount
  - [x] 3.5 `textContent` rendering, CSP meta tag
  - _Requirements: 3.1-3.9, 4.9_

- [x] 4. Home screen install
  - [x] 4.1 Manifest, icons, iOS meta tags
  - [x] 4.2 Service worker and registration
  - _Requirements: 1.1-1.4_

- [x] 5. Documentation
  - [x] 5.1 `docs/worker-setup.md`
  - [x] 5.2 `docs/shortcut-setup.md`
  - [x] 5.3 Update steering files
  - _Requirements: 2.1-2.5_

- [x] 6. Local verification
  - App loads in headless Edge with no script errors.
  - Worker tested with `wrangler dev --local-protocol=https`: capture, duplicate and bad-line handling, `accepted`/`duplicates`/`rejected` counts, currency detection, token separation (401s), 404, `/ack`, CORS allow and deny, http refused, 20-failure lockout and reset after the minute.

- [x] 7. Deploy the Inbox
  - [x] 7.1 Install Node.js
  - [x] 7.2 `wrangler login` (user approves in browser)
  - [x] 7.3 Create D1 database, put `database_id` in `wrangler.toml`, apply `schema.sql`
  - [x] 7.4 Set `ALLOWED_ORIGIN` to the GitHub Pages origin (`https://aliakhtarmdh.github.io`)
  - [x] 7.5 Generate two tokens and store as secrets
  - [x] 7.6 `wrangler deploy` (live at `https://receipt-inbox.kisealidev.workers.dev`)
  - [x] 7.7 Narrow the CSP `connect-src` to the Worker origin
  - _Requirements: 4.8, 5.3_

- [x] 8. Verify the Worker
  - Live: no token 401, capture with write token, read back with read token, write token rejected on `/pending`, read token rejected on `/capture`, `/ack` deletes. Duplicates and rate limit were verified locally (task 6).
  - _Requirements: 2.6, 4.2, 4.4, 5.1_

- [x] 8a. Per-IP rate limit (security review before publishing)
  - [x] 8a.1 Replace global lockout with per-client counters (`auth_failures_ip`), IPv6 grouped by /64, keyed hash
  - [x] 8a.2 Apply `schema.sql` to the remote database and redeploy (version 873e8b1a)
  - [x] 8a.3 Live check: read token 200, 21 wrong tokens all 401, same IP locked (401), unlocked after the minute (200). Isolation between different IPs not tested live; follows from keying on `CF-Connecting-IP`
  - _Requirements: 4.4_

- [ ] 9. Publish the app
  - Commit and push to `main` so GitHub Pages serves the app, manifest, service worker and icons.

- [ ] 10. iPhone setup (user, on the phone)
  - [ ] 10.1 Add to Home Screen from Safari
  - [ ] 10.2 Enter the Inbox URL and read token in app settings
  - [ ] 10.3 Create the queue file, Flush shortcut, Transaction automation and daily automation
  - [ ] 10.4 Check what the Transaction variables contain and adjust the Shortcut text
  - _Requirements: 1.1, 2.1-2.5_

- [ ] 11. End-to-end test
  - One real Apple Pay payment appears as a Pending Entry, can be added, and does not reappear.
  - Offline test: pay with airplane mode on, then confirm it arrives after the next flush.
  - _Requirements: 2.2-2.4, 3.1-3.6_
