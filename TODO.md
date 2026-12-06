# TODO

## Editable merchant name on a Pending Entry

Status: UI mockup shown, not built. Waiting for go-ahead.

Today a Pending Entry (Apple Pay capture in the Inbox card) only lets you change the category, plus the RM amount for foreign currency. The merchant name is plain text, so names like `GRAB*A-8KQ2` end up in the log unchanged, and the Entry edit row has no merchant field either.

Planned change:
- Add a **Merchant name** text field to each Pending Entry in `renderInbox` (`index.html`), prefilled with what Apple Pay sent.
- Show the original name under the field with a **Reset** link.
- On **Add to log**, save the edited name as the Entry's `merchant`. Use `textContent` and `.value`, never `innerHTML`, for anything that comes from the Inbox.
- Keep the Add button dimmed for foreign currency until the RM amount is entered, as now.

Open questions:
- Should the new name be remembered, so the next payment from the same raw merchant arrives already renamed? (`r2e.merchantcat.v1` already remembers merchant to category.)
- Should the Entry edit row in the log also get a merchant field, for entries that are already added?
- Should an empty name be blocked, or fall back to the original?

Mockup (scratchpad, may be cleared): `/private/tmp/claude-501/s/563619366441/scratchpad/edit/index.html`

## Feature ideas

Status: mockups shown, none built. Mockup (scratchpad, may be cleared): `/private/tmp/claude-501/s/563619366441/scratchpad/ideas/index.html`

Suggested build order: search and filter, back up and restore, Insights and calendar, budget, receipt matching.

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

### Not planned
- Real receipt scanning. Extraction is simulated today. Doing it for real needs an AI service and a backend, which changes the privacy decision in `docs/adr/0001-hosted-inbox-for-wallet-capture.md`.
