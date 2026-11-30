# Requirements: Apple Pay capture and home screen install

## Introduction

The Receipt to Expense Log is a static single-page app. This feature lets the user install it on the iPhone home screen and have each Apple Pay payment recorded automatically through an iOS Shortcut. Payments pass through a hosted Inbox (Cloudflare Worker + D1, free plan) and arrive in the app as Pending Entries. Terms are defined in `GLOSSARY.md`. The hosting decision is in `docs/adr/0001-hosted-inbox-for-wallet-capture.md`.

Out of scope: capturing bank notifications, SMS or email (iOS gives Shortcuts no trigger for app notifications), real receipt OCR, currency conversion, push notifications.

## Requirements

### Requirement 1: Install on the home screen

**User Story:** As a user, I want to add the app to my iPhone home screen, so that I can open it like a normal app.

#### Acceptance Criteria
1. WHEN the site is opened in Safari THEN the system SHALL offer a manifest, icons and iOS meta tags so Add to Home Screen creates a standalone app named "Receipts".
2. WHEN the app is opened without a network connection THEN the system SHALL load the last cached app shell.
3. WHEN a new version is deployed THEN the system SHALL load it from the network first and fall back to the cache only if offline.
4. The service worker SHALL NOT intercept or cache requests to other origins, including the Inbox.

### Requirement 2: Capture Apple Pay payments

**User Story:** As a user, I want each Apple Pay payment sent to the Inbox automatically, so that I do not type it in.

#### Acceptance Criteria
1. WHEN a Wallet Transaction occurs on a selected card THEN the Shortcut automation SHALL run immediately without asking.
2. The Shortcut SHALL append the payment to a retry file before sending, then send the whole file to `POST /capture`.
3. IF the Inbox confirms with `ok: true` THEN the Shortcut SHALL clear the retry file.
4. IF the phone is offline or the request fails THEN the retry file SHALL be kept unchanged.
5. The retry file SHALL be flushed on every automation run, by a daily automation, and by a manual shortcut.
6. WHEN the same merchant, amount and timestamp are received again THEN the Inbox SHALL ignore the duplicate and still report success.
7. IF a line in the body is invalid THEN the Inbox SHALL drop that line, count it in `rejected`, and still store the valid lines.
8. IF the amount text has a currency code or `RM` THEN the Inbox SHALL store that currency. IF it has only a symbol THEN the Inbox SHALL store `XXX` (unknown).

### Requirement 3: Review Pending Entries

**User Story:** As a user, I want to review captured payments before they enter my log, so that wrong categories or amounts do not slip in.

#### Acceptance Criteria
1. WHEN the app opens, returns to the foreground, or the user taps Refresh THEN the app SHALL pull from `GET /pending`.
2. The app SHALL save pulled items to local storage BEFORE calling `POST /ack`, and SHALL NOT acknowledge if saving fails.
3. WHEN pending items exist THEN the app SHALL list each with merchant, amount, date, card and a category selector, and show a count badge on the Board tab.
4. WHEN the user taps Add to log THEN the app SHALL create an Entry dated in the user's local time, remove the Pending Entry and remember the merchant's category.
5. WHEN the user taps Dismiss THEN the app SHALL remove the Pending Entry without creating an Entry.
6. WHEN an item the user already confirmed or dismissed is pulled again THEN the app SHALL ignore it.
7. WHEN a merchant has a remembered category THEN the app SHALL preselect it. Otherwise it SHALL preselect "Other".
8. IF the currency is not MYR THEN the app SHALL flag the item and require the user to enter the RM amount before adding it.
9. The app SHALL render all text from the Inbox with `textContent`, never `innerHTML`.

### Requirement 4: Secure the Inbox

**User Story:** As the owner, I want the Inbox locked down, so that nobody else can read or write my spending data.

#### Acceptance Criteria
1. The Inbox SHALL accept only HTTPS requests and the `Authorization: Bearer` header, never tokens in URLs.
2. The write token SHALL be accepted only on `/capture`. The read token SHALL be accepted only on `/pending` and `/ack`.
3. The Inbox SHALL compare tokens in constant time.
4. WHEN 20 failed authentications come from one client IP (IPv6 grouped by /64) in one minute THEN the Inbox SHALL reject further requests from that client until the next minute, and SHALL NOT block other clients.
5. The Inbox SHALL limit request body size, line count, acknowledgement size and stored item count, and validate every field.
6. The Inbox SHALL add CORS headers only to `/pending` and `/ack`, and only for the configured origin.
7. The Inbox SHALL return generic error messages.
8. Secrets SHALL exist only as Cloudflare secrets, and SHALL NOT be committed to the repo.
9. The app SHALL include a Content-Security-Policy limiting network access to its own origin and the Worker.

### Requirement 5: Data lifetime and cost

**User Story:** As the owner, I want captured data kept only as long as needed, and no cost.

#### Acceptance Criteria
1. WHEN the app acknowledges items THEN the Inbox SHALL delete them.
2. WHEN an item is older than 30 days THEN a daily cron SHALL delete it.
3. The solution SHALL run on the Cloudflare Workers Free plan and D1 Free plan, with no card required.
