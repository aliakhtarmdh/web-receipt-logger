# Product

Receipt to Expense Log: a single-page web app for logging receipts as expenses. The month is presented as a game board, and each day with a logged receipt advances a pawn.

## Core flow
1. **Capture**: the user uploads or snaps a receipt image. The app shows extracted merchant, items, total, date and a guessed category for review and edit.
2. **Log**: confirmed entries appear in a monthly list and board. Entries can be edited, expanded to show items, or deleted.
3. **Export**: pick a date range, preview matching entries, then export CSV or JSON, or copy as text.

## Notes
- This is a demo. Receipt "extraction" is simulated: `handleFile` picks a random entry from `SAMPLE_RECEIPTS` and jitters prices. There is no real OCR and no backend.
- Currency is Malaysian Ringgit (RM). Locale is `en-MY`.
- Entries are stored only on the user's device (localStorage). The app ships with sample entries and has a "Reset to sample data" control.
- Installable on the iPhone home screen. An iOS Shortcut sends each Apple Pay Wallet Transaction to a hosted Inbox (Cloudflare Worker, free plan). The app pulls them as Pending Entries that the user confirms, edits or dismisses. Bank notifications are not supported.
- Terms are defined in `GLOSSARY.md`.
- Supports light and dark themes.
