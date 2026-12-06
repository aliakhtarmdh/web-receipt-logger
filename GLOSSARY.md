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

**Pending Entry**:
A captured item the user has not yet confirmed. It becomes an Entry on confirmation.
_Avoid_: Draft, unconfirmed expense
