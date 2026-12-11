# TODO

## Editable merchant name on a Pending Entry

Status: built on branch `feature/editable-merchant-name`, checked in the browser, not merged or pushed.

Decisions: a **Merchant name** field on each Pending Entry, prefilled with the remembered rename or the Apple Pay name. A **Reset** link and a **Remember this name** checkbox (on by default) appear once the name differs. Renames are stored in `r2e.merchantname.v1`, matched on the exact Apple Pay name ignoring case. An empty name falls back to the Apple Pay name. The log's Edit row also has a Merchant field (empty keeps the current name).

Not done: matching on a prefix such as `GRAB*`, so names with changing codes still need one rename each.

## Feature ideas

Status: built on branch `feature/editable-merchant-name` and reviewed (rename, month and search, backup and restore, Settings categories and appearance, receipt matching, Insights with calendar, monthly budget). Not merged or pushed. Still not built: Settings formats, Inbox and Data sections. Mockup (scratchpad, may be cleared): `/private/tmp/claude-501/s/563619366441/scratchpad/ideas/index.html`

Suggested build order: search and filter, back up and restore, Settings (categories first), Insights and calendar, budget, receipt matching.

### Search and filter the log
- Search box by merchant, category chips, and a month switcher on the log.
- Why: the log only grows. Check first whether the log already has month switching.

### Back up and restore
- Add **Download backup** and **Restore from file** on the Export screen, with "Last backup" shown.
- Restore must ask before replacing anything.
- Why: export exists but import does not, and the log lives only in `localStorage`.

### Insights tab
- New tab with a category donut for the month and a "vs last month" comparison.
- Uses existing Entry categories and amounts, no new data.

### Calendar view (by month and by date range)
- A **Categories | Calendar** toggle in Insights.
- Month grid shows each day's total, shaded light to dark by spend. Tapping a day lists its entries. Arrows change month.
- Date range: presets (This week, This month, Last 30 days, Custom) and drag across days. A summary card shows total, entry count, average per day and top day, with **Export this range** (reuse the existing CSV/JSON export) and **See entries**.
- Uses only Entry date and amount. Share per-day totals with Insights.

### Monthly budget
- Set a monthly limit. The Board header shows a progress bar and "RM x left, N days to go".
- Needs a new stored setting (new localStorage key, versioned).
- Open: one overall budget, or per category?

### Match a receipt to an Apple Pay payment
- When a Pending Entry looks like an existing Entry (same amount, close date, similar merchant), offer **Same purchase, link it** or **Add separately**.
- Linking keeps the receipt items and adds the card detail, so there is no duplicate Entry.
- Open: matching rules (amount tolerance, date window) and how a link is stored on the Entry.
- Needs the most care of the list.

### Settings screen
- A new **Settings** screen that gathers the controls below. Needs a new versioned localStorage key (for example `r2e.settings.v1`) and a migration path for existing data.
- **Categories**: add, rename, remove and reorder spending types, each with an emoji and a colour. Today `CATEGORIES` is a hard-coded list of 7 in `index.html` (used by the Add form, the log edit row, `renderInbox` and `validCategory`), so it must become stored state.
  - Open: removing a category that existing Entries use. Suggest asking which category to move them to, never deleting Entries.
  - Open: `r2e.merchantcat.v1` remembers merchant to category, so renamed or removed categories need that map fixed up.
- **Appearance**: Light, Dark or Follow system (today there is a toggle saved in `r2e.theme.v1`), plus accent colour choices (purple stays the default).
- **Currency and format**: default currency (RM), date format, first day of the week (matters for the calendar view).
- **Inbox**: show connection status and last pull, and set the Worker URL and read token on the device instead of editing code. Also an auto-pull on open on/off switch.
- **Budget**: the monthly limit from the Monthly budget idea lives here.
- **Data**: Download backup, Restore from file, and Clear all data with a confirmation. Shares the backup work above.
- **About**: app version and a link to the privacy note (Entries never leave the device).
- Suggested order: Categories first (biggest real gain), then Appearance, then Data, then the rest.

### Push notifications (tech debt, not started)
- Today the app sends no notifications (no `pushManager` or `showNotification` code in the app, service worker or Worker).
- Most useful: a push when a Wallet Transaction is captured ("RM 12.00 at Starbucks, tap to log it"). Works on iPhone only for the installed home-screen app (iOS 16.4+) after the user taps to allow.
- Needs: store a push subscription in D1, send an encrypted Web Push from the Worker on `/capture`, VAPID keys as secrets, a `push` handler in `sw.js`, and a CSP check.
- First test: Web Push encryption may not fit the Worker's free-plan limit (10 ms CPU per request). Try it before building.
- Privacy: storing a push subscription is new data in the Inbox. Update `docs/adr/0001-hosted-inbox-for-wallet-capture.md` first.
- Not possible without a server: scheduled reminders or weekly summaries while the app is closed.

### Not planned
- Real receipt scanning. Extraction is simulated today. Doing it for real needs an AI service and a backend, which changes the privacy decision in `docs/adr/0001-hosted-inbox-for-wallet-capture.md`.
