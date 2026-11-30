# Structure

```
.
├── index.html                    # Entire app: markup, CSS, JS
├── manifest.webmanifest          # PWA manifest (home screen install)
├── sw.js                         # Minimal service worker (offline shell)
├── icons/                        # App icons (180, 192, 512 px)
├── worker/                       # Cloudflare Worker "Inbox" (separate deploy)
│   ├── src/index.js              #   /capture, /pending, /ack
│   ├── schema.sql                #   D1 tables
│   └── wrangler.toml             #   config (no secrets)
├── docs/
│   ├── worker-setup.md           # Deploy the Inbox
│   ├── shortcut-setup.md         # iPhone: home screen and Apple Pay Shortcut
│   └── adr/                      # Architecture decisions
├── GLOSSARY.md                   # Domain terms (Entry, Pending Entry, Inbox, ...)
├── README.md
└── .github/workflows/static.yml  # GitHub Pages deploy on push to main
```

## Inside `index.html`
1. `<head>`: Content-Security-Policy, manifest and iOS meta tags, then `<style>`.
2. `<body>`: header with theme toggle, three sections (`#sec-capture`, `#sec-log`, `#sec-export`), Inbox settings `<details>`, bottom `.tabbar`, `#toast`. The Apple Pay captures card (`#inboxCard`) sits at the top of `#sec-log`.
3. `<script>` (single IIFE): helpers, state and persistence, board and log rendering, receipt capture, export, Inbox pull and Pending Entries, theme and event wiring.

## Guidance
- Use the terms in `GLOSSARY.md` in code, UI text and docs.
- Keep app code in `index.html`. Worker code stays in `worker/` and must not import from the app.
- Elements are found by `id`. Keep ids stable when editing markup.
