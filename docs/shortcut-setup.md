# iPhone setup: home screen app and Apple Pay capture

## 1. Add the app to the home screen
1. Open the site in **Safari** on the iPhone.
2. Tap Share, then **Add to Home Screen**, then Add.
3. Open the app from the home screen icon (not Safari). Scroll to the bottom, open **Apple Pay Inbox settings**, enter the Inbox URL and the **read token**, and tap Save and connect.

The home-screen app and Safari keep separate data. Always use the home-screen icon.

## 2. Create the queue file (once)
Payments are first written to a file, then sent. If the phone is offline, the file keeps them and they are sent next time.

1. Open Shortcuts, tap +, add **Save File** with the text input set to an empty line.
2. Set destination to iCloud Drive > Shortcuts, name `receipt-queue.txt`, turn off Ask Where to Save, turn on Overwrite. Run it once, then delete this shortcut.

## 3. "Flush receipts" shortcut
Sends the whole queue file and clears it only if the Inbox confirms.

1. **Get File**: `receipt-queue.txt` from the Shortcuts folder (turn off Error If Not Found).
2. **Get Contents of URL**
   - URL: `https://receipt-inbox.<your-subdomain>.workers.dev/capture`
   - Method: POST
   - Headers: `Authorization` = `Bearer <WRITE_TOKEN>`, `Content-Type` = `text/plain`
   - Request Body: File, choose the file from step 1.
3. **Get Dictionary Value** for key `ok` from Contents of URL.
4. **If** that value **is** `1` (Shortcuts shows true as 1):
   - **Save File**: empty text to `receipt-queue.txt`, Overwrite on.
   - Otherwise: **Show Notification** "Receipt send failed, will retry".

Add this shortcut to the home screen if you want a manual retry button.

If the phone is offline, "Get Contents of URL" fails and Shortcuts stops. The file is untouched, which is what we want.

## 4. Apple Pay automation
1. Shortcuts > **Automation** > + > **Transaction**.
2. Pick the cards to watch. Choose **Run Immediately** (not Run After Confirmation).
3. Actions, in order:
   1. **Replace Text**: in `Merchant`, replace `"` with `\"` (so quotes in names don't break the line).
   2. **Format Date**: Current Date, format ISO 8601.
   3. **Text**, one line exactly:
      `{"merchant":"<Replaced Text>","amount":"<Amount>","card":"<Card or Pass>","timestamp":"<Formatted Date>"}`
      Insert each value as a variable from the Shortcut Input / earlier actions.
   4. **Append to File**: that text to `receipt-queue.txt` (Shortcuts folder), Make New Line on.
   5. **Run Shortcut**: `Flush receipts`.

Check the Transaction variables once: add a **Show Result** with `Amount` and look at what it prints. If the amount has a symbol only (like `$`), the app will mark the payment as foreign currency and ask for the RM amount.

## 5. Daily retry
Automation > + > **Time of Day** 9:00 PM, Daily, **Run Immediately**, action **Run Shortcut** `Flush receipts`.

## Notes
- The write token is stored inside the Shortcut. Anyone who can open the Shortcut can see it. It can only add items.
- If two payments happen within a few seconds, the second one can be lost: one run may clear the file after the other run has appended to it.
- Notifications from banks are not supported. iOS gives Shortcuts no trigger for them.
