# Data handling, export, and deletion

## What is stored

- Authenticated LINE webhook bodies and individual authorized events
- Original UOB alert text
- Card suffix only, never a full card number
- Parsed amount, currency, merchant, date, and available-credit metadata
- Balanced ledger postings, reviews, categories, notes, and exact alias rules

Application logs contain only generic failures and status codes. They must not contain request bodies, raw messages, LINE user IDs, channel credentials, OAuth secrets, or access tokens.

## Export

- JSON includes transactions, raw events, rules, accounts, categories, and ledger detail for full personal recovery.
- CSV contains one row per transaction for spreadsheet use.
- Both routes require the allowlisted GitHub session and send `Cache-Control: no-store`.

Download an export periodically and keep it in encrypted device or cloud storage that you control. Free hosting does not replace a personal backup.

## Permanent deletion

The Settings page requires all three conditions:

1. The allowlisted GitHub identity.
2. A login issued within the previous five minutes; otherwise sign out and back in.
3. The exact typed phrase `DELETE ALL DATA`.

Deletion removes deliveries, events, transactions, postings, reviews, merchant aliases, merchant records, and UOB card accounts. Empty category definitions remain so the application can accept a future alert without repair. Deletion cannot be undone except from a prior personal export.
