# Receipt to Expense Log

A personal expense log where each spending event is recorded as an entry. Entries come from uploaded receipts or from captured payment events.

## Language

**Entry**:
One confirmed expense in the log, with a date, category, amount and optional note and items.
_Avoid_: Expense, record, row

**Receipt**:
A photographed or uploaded image of a purchase, read into merchant, items and total before becoming an Entry.
_Avoid_: Bill, invoice

**Wallet Transaction**:
An Apple Pay payment reported by the iOS Shortcuts "Transaction" automation, with merchant, amount and card but no items or image.
_Avoid_: Payment, notification

**Capture**:
The act of a Shortcut sending a Wallet Transaction to the Inbox.
_Avoid_: Sync, import

**Inbox**:
The hosted temporary holding place for captured Wallet Transactions until the app pulls them.
_Avoid_: Queue, server, backend

**Merchant name**:
The name shown for an Entry's seller. For a Wallet Transaction it starts as the name Apple Pay sent (the _Apple Pay name_) and the user may rename it before confirming or later in the log. A rename can be remembered for the next Wallet Transaction with the same Apple Pay name.
_Avoid_: Title, display name, payee

**Category**:
A spending type an Entry belongs to. The user can add, rename, recolour and remove them in Settings. "Other" always exists. Removing one moves its Entries to another Category.
_Avoid_: Tag, label, spending type

**Settings**:
The screen, opened from the gear button, where the user changes Categories, the look of the app (Light, Dark or System, plus an Accent) and the monthly Budget.
_Avoid_: Preferences, options

**Accent**:
The highlight colour of the app. Purple is the default.
_Avoid_: Theme colour

**Budget**:
One overall spending limit for the calendar month, shown as a progress bar on the Board.
_Avoid_: Cap, allowance

**Backup**:
A file holding the log, remembered names and categories and the Budget, downloaded from the Score section. Restoring either replaces the log or merges into it, after asking.
_Avoid_: Export (an export is the CSV or JSON of a date range, not a full backup)

**Link**:
Joining a Pending Entry to an existing Receipt Entry that is the same purchase, so the log has one Entry, not two. It can be undone right after.
_Avoid_: Merge, dedupe

**Insights**:
The tab that shows spending by Category for a month, compared with last month, and a calendar of daily totals with date-range selection.
_Avoid_: Reports, stats, analytics

**Pending Entry**:
A captured item the user has not yet confirmed. It becomes an Entry on confirmation.
_Avoid_: Draft, unconfirmed expense
