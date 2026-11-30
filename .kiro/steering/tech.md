# Tech

## Stack
- App: plain HTML, CSS and vanilla JavaScript in a single file, `index.html`. No build step, package manager or framework.
- PWA: `manifest.webmanifest`, `sw.js` (network-first, same-origin only) and `icons/`.
- Inbox: Cloudflare Worker + D1 in `worker/`, on the **free plan only**. Deployed separately with Wrangler. See `docs/adr/0001-hosted-inbox-for-wallet-capture.md`.
- Hosting: GitHub Pages, deployed by `.github/workflows/static.yml` on push to `main`. The whole repo root is published, so never commit secrets.

## App conventions
- JS lives in one IIFE inside a `<script>` tag with `"use strict"`. Use ES5 style: `var`, `function` declarations, string concatenation. No modules, classes or build tooling unless asked.
- CSS is in one `<style>` block organized by `/* = section = */` comments. Use the CSS variables in `:root`, and add `body.dark` overrides when needed.
- Rendering is imperative: `renderBoard`, `renderLog`, `renderInbox`, `renderExportPreview` rebuild DOM from state.
- **Security rule:** text that comes from outside the app (Inbox items, merchant names) must be set with `textContent`, never `innerHTML`.
- Persistence is JSON in localStorage, wrapped in try/catch: `r2e.entries.v1`, `r2e.theme.v1`, `r2e.sync.v1` (Inbox URL and read token), `r2e.inbox.v1` (Pending Entries), `r2e.seen.v1` (confirmed or dismissed keys), `r2e.merchantcat.v1` (merchant to category). Bump the key version or migrate when a shape changes.
- Pulling from the Inbox must save locally before calling `/ack`, so a failure never loses a capture.
- Entry shape: `{ id, date (YYYY-MM-DD), category, amount (RM), note, merchant?, items?, source? }`. Categories are in `CATEGORIES`.
- A Content-Security-Policy meta tag limits network access to the site and `*.workers.dev`. Update it if new origins are needed.
- Keep layout mobile-first (breakpoint about 560px). Keep the file saved as UTF-8 (it contains emoji).

## Worker conventions (`worker/src/index.js`)
- Two secrets only in Cloudflare (`WRITE_TOKEN`, `READ_TOKEN`), sent as `Authorization: Bearer`, compared in constant time. The write token can only call `/capture`, the read token only `/pending` and `/ack`.
- Keep per-request CPU and D1 queries small (free plan: 10 ms CPU, 100,000 requests/day, 100,000 D1 rows written/day).
- CORS only on `/pending` and `/ack`, only for `ALLOWED_ORIGIN`. Return generic errors.
- Never commit tokens, `.dev.vars` or `.env`.

## Commands
- Run the app locally: open `index.html`, or `python -m http.server 8000` (needed to test the service worker).
- Worker deploy and setup: see `docs/worker-setup.md` (`npx wrangler deploy` from `worker/`). Needs Node.js.
- iPhone and Shortcut setup: `docs/shortcut-setup.md`.
- Build, test, lint: none.
