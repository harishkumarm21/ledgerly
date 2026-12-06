# CSV Import / Export Cheat Sheet

## 1. Files

```
src/lib/csv.ts                 csvCell (escape + formula guard) · parseCsv (state machine)
src/lib/csv-import.ts          importTransactionsCsv: validate all rows → createMany
src/lib/data/transactions.ts   buildWhere (shared with the list) · listForExport
src/app/(app)/transactions/
├── export/route.ts            GET → CSV download (uses current filters)
└── import/                    page · import-form · actions (file upload)
```

## 2. Export

```
"Export CSV" link → /transactions/export?type=EXPENSE&from=...   (same filters as the list)
route.ts: getCurrentUser → 401 if none
          parseFilters → buildWhere → findMany (cap 10,000)
          rows → CSV text → Response with:
            Content-Type: text/csv; charset=utf-8
            Content-Disposition: attachment; filename="ledgerly-transactions-2026-12-06.csv"
          "﻿" BOM → Excel shows ₹ correctly
```

| Point | Why |
|---|---|
| Route Handler (`route.ts`), not a page | Returns a file, not HTML |
| `<a href>`, not `<Link>` | A download, not client-side navigation |
| Reuses `buildWhere` | Export = exactly what the user is looking at |
| 401 instead of redirect | An API-style endpoint answers with a status code |

## 3. CSV rules (`csv.ts`)

| Case | Handling |
|---|---|
| Comma / quote / newline in a value | Wrap in quotes, double inner quotes: `"He said ""hi"""` |
| Value starts with `= + - @` | Prefix `'` → **CSV/formula injection** blocked in Excel |
| Excel BOM, CRLF, blank lines, multi-line quoted cells | Handled by the parser's state machine |

## 4. Import

```
<input type="file" name="file"> → Server Action (FormData) → File
  checks: is a File · .csv · ≤ 1 MB · rate limit 10/hour
  parseCsv → header → column index by name (order doesn't matter)
  every row: Zod (date/type/amount) → account name → id → category name → id (matching type)
  ANY error → import nothing, return "Row N: ..." list
  all valid → createMany (one bulk INSERT)
```

| Decision | Why |
|---|---|
| All-or-nothing | No half-imported file; the user fixes and re-uploads |
| Errors with row numbers | The user can find the line in Excel |
| Names, not ids | Humans edit CSVs; ids are meaningless to them |
| Lookups via `Map` built once | O(1) per row instead of a DB query per row |
| Accepts `YYYY-MM-DD` and `DD/MM/YYYY`, strips `₹ ,` | Real-world spreadsheets |
| Only the user's accounts/categories | Names are resolved within `userId` |
| 1 MB / 2,000 rows | Bounded work per request (Server Actions default to a 1 MB body) |

## 5. Interview answers

| Question | Answer |
|---|---|
| How does export work? | A route handler reuses the list's filter builder, streams CSV text with `Content-Disposition: attachment`, and is protected by the session |
| What is CSV injection? | Cells starting with `=` can run as formulas in Excel; I prefix them with `'` on export |
| How do you validate an import? | Parse, map columns by header name, validate every row with Zod and name lookups, collect errors with row numbers, and insert only if all rows pass |
| Why all-or-nothing? | Partial imports leave the data in an unknown state and make re-uploading create duplicates |
| How do you keep it fast? | One query each for accounts and categories into Maps, then a single `createMany` |
| How do you upload a file in Next.js without an API route? | A form with `<input type="file">` posts FormData to a Server Action, which receives a `File` and reads `await file.text()` |
