# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A personal expense log ("Receipt to Expense Log"). Two deployables live in one repo:

1. **The app**: the whole front end is one file, [index.html](index.html) (markup, CSS and one JS IIFE). It is a PWA ([manifest.webmanifest](manifest.webmanifest), [sw.js](sw.js)) published to GitHub Pages by [.github/workflows/static.yml](.github/workflows/static.yml) on every push to `main`. The workflow uploads the **entire repo root**, so anything committed is public.
2. **The Inbox**: a Cloudflare Worker + D1 database in [worker/](worker/), deployed separately with Wrangler. It is a temporary holding place for Apple Pay Wallet Transactions.

## Commands

There is no build, lint or test tooling, and no package manager at the root.

- Run the app: open `index.html`, or `python3 -m http.server 8000` (needed to exercise the service worker).
- Deploy the Inbox: `npx wrangler deploy` from `worker/`. Setup, D1 schema and secrets are in [docs/worker-setup.md](docs/worker-setup.md). iPhone and Shortcut setup is in [docs/shortcut-setup.md](docs/shortcut-setup.md).
- Deploying the app is just pushing to `main`.

## Architecture (the part that spans files)

Why the Inbox exists: an iOS Shortcut cannot write to a home-screen web app's `localStorage`, because iOS keeps Safari and home-screen storage separate ([ADR 0001](docs/adr/0001-hosted-inbox-for-wallet-capture.md)). So the data path is:

```
iOS Shortcut --POST /capture (WRITE_TOKEN)--> Worker/D1 Inbox
App --GET /pending (READ_TOKEN)--> Pending Entries (localStorage) --user confirms--> Entry
App --POST /ack (READ_TOKEN)--> Worker deletes pulled items
```

- Entries (the log) never leave the device. Only un-pulled Wallet Transactions sit in D1. Unpulled items expire after 30 days via the Worker's daily cron.
- The app must **save pulled items locally before calling `/ack`**, so a failure never loses a capture.
- The Worker dedupes on a UNIQUE `(merchant, amount_cents, ts)` constraint, so Shortcut retries are safe. `/capture` accepts several JSON objects, one per line, because the Shortcut resends its retry file as-is.
- The two tokens are separate: the write token can only call `/capture`, the read token only `/pending` and `/ack`. Both are Cloudflare secrets, never committed. CORS is only added to `/pending` and `/ack`, and only for `ALLOWED_ORIGIN` (set in [worker/wrangler.toml](worker/wrangler.toml)).
- The Worker must stay on the Cloudflare **free plan** (10 ms CPU per request), so keep requests and D1 queries small.
- Receipt "extraction" in the app is simulated (`handleFile` picks from `SAMPLE_RECEIPTS`). There is no OCR and no real backend for receipts.
- Currency is RM (MYR), locale `en-MY`. The Worker flags unknown currencies as `XXX` so the app can ask for the RM amount.

## Conventions

- Use the terms in [GLOSSARY.md](GLOSSARY.md) (Entry, Receipt, Wallet Transaction, Capture, Inbox, Pending Entry) in code, UI text and docs. Avoid the "Avoid" synonyms listed there.
- App JS is ES5 style in one `"use strict"` IIFE: `var`, function declarations, string concatenation. No modules, classes, frameworks or build step unless asked. The Worker uses the same style.
- Keep app code in `index.html`. Worker code stays in `worker/` and must not import from the app.
- Elements are found by `id`. Keep ids stable when editing markup.
- Rendering is imperative (`renderBoard`, `renderLog`, `renderInbox`, `renderExportPreview` rebuild DOM from state).
- Anything from outside the app (Inbox items, merchant names) must be set with `textContent`, never `innerHTML`.
- localStorage keys are versioned (`r2e.entries.v1`, `r2e.theme.v1`, `r2e.sync.v1`, `r2e.inbox.v1`, `r2e.seen.v1`, `r2e.merchantcat.v1`, `r2e.merchantname.v1`, `r2e.settings.v1`, `r2e.lastbackup.v1`). Bump the version or migrate when a stored shape changes. All access is wrapped in try/catch.
- Entry shape: `{ id, date (YYYY-MM-DD), category, amount (RM), note, merchant?, items?, source?, linkedKey? }`. Categories come from `CATEGORIES`.
- A Content-Security-Policy meta tag limits network access to the site and `*.workers.dev`. Update it if a new origin is needed. The service worker only handles same-origin GETs (network-first), so Inbox requests are never cached. If you change the shell file list in `sw.js`, bump `CACHE`.
- CSS lives in one `<style>` block with `/* = section = */` headings, uses the `:root` variables, and adds `body.dark` overrides. Layout is mobile-first (breakpoint about 560px). Keep `index.html` saved as UTF-8 (it contains emoji).

## Specs

[.kiro/specs/apple-pay-capture/](.kiro/specs/apple-pay-capture/) holds the requirements, design and task list for the Apple Pay capture feature. [.kiro/steering/](.kiro/steering/) holds product, structure and tech notes that this file summarizes.
