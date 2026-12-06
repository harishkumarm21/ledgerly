# Transactions Cheat Sheet

## 1. Files

```
src/lib/
├── validations/transaction.ts  transactionSchema (+superRefine rules) · parseFilters (URL → filters)
├── data/transactions.ts        listTransactions (page + count + sums) · getTransaction · getTransactionOptions
└── dates.ts                    parseDay · toDayString · formatDay · todayString (Asia/Kolkata)

src/app/(app)/transactions/
├── page.tsx                    filters + income/expense/net + list + pagination
├── filters.tsx                 <form method="get"> → URL query string
├── pagination.tsx              Previous / Next links that keep the filters
├── transaction-form.tsx        type switch · amount · date · account · category | to-account · note
├── transaction-row-actions.tsx edit · delete
├── actions.ts                  create · update · delete + checkReferences
└── new/ · [id]/edit/
```

## 2. One table, three types

| Type | accountId | toAccountId | categoryId | Effect on balances |
|---|---|---|---|---|
| EXPENSE | from | null | expense category | account − amount |
| INCOME | into | null | income category | account + amount |
| TRANSFER | from | to | null | from − amount, to + amount |

- `amount` is always positive; `type` gives the direction.
- A transfer is **one row**, so it's atomic by design: there's never a half-saved transfer.

## 3. Validation layers

```
Browser   type="number" step="0.01" min="0.01"        UX only
Zod       fields: amount > 0, max 2 decimals, valid date, ids present
          superRefine: TRANSFER → toAccountId ≠ accountId
                       INCOME/EXPENSE → categoryId required
Server    checkReferences: accounts + category belong to THIS user
          category.type === transaction type
DB        FKs + userId on every query
```

| Code | Meaning |
|---|---|
| `z.preprocess(v => v === "" ? undefined : v, ...)` | Empty `<select>` → "not given" |
| `.superRefine((data, ctx) => ctx.addIssue({ path, message }))` | Rules across fields, errors attached to one field |
| `z.iso.date()` | Real calendar date `YYYY-MM-DD` |
| `checkReferences` | Ids from the browser are **untrusted**: someone could post another user's account id |

## 4. Filters in the URL

```
<form method="get" action="/transactions">   →   /transactions?type=EXPENSE&accountId=abc&from=2026-12-01&page=2
                                                         │
page.tsx  searchParams → parseFilters (Zod .catch → never crashes) → buildWhere → Prisma
```

| Why URL state | |
|---|---|
| Shareable / bookmarkable | Copy the link, same results |
| Back button works | Each filter change is a URL |
| No client state | Server Component re-renders with the filters |
| Works without JS | Native GET form |

| Filter | Prisma `where` |
|---|---|
| always | `{ userId }` |
| type | `{ type }` |
| account | `OR: [{ accountId }, { toAccountId }]` (includes incoming transfers) |
| category | `{ categoryId }` or `null` for "Uncategorised" |
| search | `note: { contains: q, mode: "insensitive" }` (SQL `ILIKE`) |
| date range | `date: { gte: from, lte: to }` |

## 5. Pagination

```ts
skip: (page - 1) * PAGE_SIZE,   // offset
take: PAGE_SIZE,                // 20 per page
count({ where })                // total → pageCount = ceil(total / 20)
```
- Three queries in `Promise.all`: page rows, total count, sums by type.
- **Offset vs cursor:** offset is simple and supports "page N"; cursor (`cursor: { id }`) is faster for huge tables and stable during inserts (infinite scroll).

## 6. Dates

| Problem | Fix |
|---|---|
| A transaction date is a calendar day, not a moment | `@db.Date`, stored as UTC midnight (`parseDay`) |
| Displaying without shifting the day | `formatDay` with `timeZone: "UTC"` |
| "Today" on a UTC server for Indian users | `todayString()` in `Asia/Kolkata` |

## 7. After every change

```ts
revalidatePath("/transactions");  // the list
revalidatePath("/accounts");      // balances changed
revalidatePath("/dashboard");     // totals changed
```

## 8. Interview answers

| Question | Answer |
|---|---|
| How are transfers stored? | One row with `accountId` and `toAccountId`, so it's atomic; balances subtract from the source and add to the target |
| How do you validate rules that depend on the type? | Zod `superRefine` for shape rules, then a server check that the accounts and category belong to the user and the category type matches |
| Why check ownership of ids from the form? | Form values are user input; without the check someone could post another user's account id |
| How do filters work? | A GET form writes them to the URL; the server page parses them with Zod (`.catch` defaults) and builds a Prisma `where` |
| How is pagination done? | Offset with `skip`/`take` plus a `count` for the page total; cursor pagination is the alternative for very large tables |
| How do totals match the filters? | `groupBy({ by: ["type"], where, _sum })` with the same `where` as the list |
| Why store dates as `@db.Date`? | A transaction happens on a day; storing a timestamp would shift days across time zones |
