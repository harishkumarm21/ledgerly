# Accounts + App Layout Cheat Sheet

Diagrams, tables, code. No essays.

---

## 1. Folder structure

```
src/app/
├── (auth)/            login, register, forgot, reset   → no sidebar
├── (app)/             everything behind login           → sidebar + header
│   ├── layout.tsx     requireUser() once + AppNav + header + verify banner
│   ├── dashboard/     page.tsx · actions.ts (resend verification)
│   └── accounts/
│       ├── page.tsx               list + net worth + archived
│       ├── new/page.tsx           create form
│       ├── [id]/edit/page.tsx     edit form (dynamic segment)
│       ├── account-form.tsx       shared create/edit form ("use client")
│       ├── account-row-actions.tsx  Edit · Archive/Restore · Delete
│       └── actions.ts             create · update · archive · delete
└── page.tsx           landing (logged in → /dashboard)

src/lib/
├── data/accounts.ts      getAccountsWithBalances · getAccount   (DB reads)
├── validations/account.ts accountSchema · money · type labels   (Zod)
├── money.ts              formatMoney → ₹1,23,456.78
├── prisma-errors.ts      isPrismaError(err, "P2002")
└── routes.ts             Routes.editAccount(id)
```

**Route groups** `(auth)` / `(app)`: brackets don't appear in the URL; they let each group have its **own layout**.

---

## 2. Request flow

```
/accounts
  proxy.ts            cookie? ─ no ─► /login
  (app)/layout.tsx    requireUser() ─► sidebar + header + banner
  accounts/page.tsx   requireUser() (cached: same request, no 2nd query)
                      getAccountsWithBalances(user.id)
                        ├ account.findMany   { userId }
                        ├ transaction.groupBy [accountId, type] → SUM(amount)
                        └ transaction.groupBy [toAccountId]     → SUM(amount) transfers in
                      → balance per account (Decimal math) → cards
```

---

## 3. Balance formula

```
balance = openingBalance
        + Σ INCOME   (from this account)
        − Σ EXPENSE  (from this account)
        − Σ TRANSFER (from this account)   money leaving
        + Σ TRANSFER (toAccountId = this)  money arriving

net worth = Σ balance of active accounts
```

| Rule | Why |
|---|---|
| Computed, not stored | Can never drift out of sync with transactions |
| `groupBy` + `_sum` | The DB adds up thousands of rows → returns a few rows |
| `Prisma.Decimal` `.plus()` / `.minus()` | Exact money math (`0.1 + 0.2` problem avoided) |
| 3 queries in `Promise.all` | Run in parallel |

```ts
prisma.transaction.groupBy({
  by: ["accountId", "type"],
  where: { userId },
  _sum: { amount: true },
});
// → [{ accountId: "a1", type: "EXPENSE", _sum: { amount: Decimal(4500) } }, ...]
// SQL: SELECT "accountId", type, SUM(amount) FROM transactions WHERE "userId"=$1 GROUP BY 1, 2
```

---

## 4. CRUD map

| Operation | UI | Action | Prisma | Ownership |
|---|---|---|---|---|
| List | `accounts/page.tsx` | — | `findMany({ where: { userId } })` | `userId` filter |
| Read one | `[id]/edit/page.tsx` | — | `findFirst({ where: { id, userId } })` → `notFound()` | `id` + `userId` |
| Create | `new/page.tsx` → form | `createAccount` (createAction) | `create({ data: { ...input, userId } })` | `userId` from session |
| Update | edit form | `updateAccount` (createAction) | `updateMany({ where: { id, userId } })` → count 0 = 404 | `id` + `userId` |
| Archive / restore | button | `setAccountArchived(id, bool)` | `updateMany` | `id` + `userId` |
| Delete | button + `confirm()` | `deleteAccount(id)` | `deleteMany` → P2003 = has transactions | `id` + `userId` |

### The ownership rule
```ts
// ❌ update({ where: { id } })            → any logged-in user can edit ANY account by id
// ✅ updateMany({ where: { id, userId } }) → only matches YOUR row; count 0 → not found
```
`update` only accepts unique fields in `where`; `updateMany` / `findFirst` accept any filter, which is why they're used here.

---

## 5. Errors

| Case | Source | Result |
|---|---|---|
| Duplicate name | DB `@@unique([userId, name])` → P2002 | `AppError("DUPLICATE_NAME", ..., "name")` → under the Name field |
| Someone else's id | `count === 0` / `findFirst` null | "Account not found" / 404 page |
| Delete with transactions | `onDelete: Restrict` → P2003 | "This account has transactions. Archive it instead." |
| Bad amount | Zod `money` | "Use at most 2 decimal places" / "Enter a valid amount" |

---

## 6. New patterns

| Pattern | Code | Why |
|---|---|---|
| Shared layout auth | `(app)/layout.tsx` → `requireUser()` | One check + one UI shell for every app page |
| Still check in pages/actions | `requireUser()` again | Layouts don't run for Server Actions; `cache()` makes the repeat free |
| Dynamic segment | `[id]/edit/page.tsx`, `params: Promise<{ id }>` | `/accounts/abc/edit` → `id = "abc"` |
| `notFound()` | edit page | Renders the 404 page |
| `revalidatePath(Routes.accounts)` | after every mutation | Refresh the cached page data |
| One form, two modes | `account ? updateAccount : createAccount` | Create + edit share the UI |
| Hidden id | `<input type="hidden" name="id" />` | Edit action knows which row |
| Decimal → string | `openingBalance.toString()` | Client components only receive plain JSON values |
| `z.coerce.number()` | `money` schema | FormData values are strings |
| `z.enum(AccountType)` | account schema | Only the 4 enum values pass |
| `Record<AccountType, string>` | `ACCOUNT_TYPE_LABELS` | TS forces a label for every type |
| Active link | `usePathname()` in `AppNav` | Highlight the current page (`aria-current`) |
| `Button asChild` | `<Button asChild><Link/></Button>` | Link styled as a button, still a real `<a>` |
| Soft delete | `isArchived` | Hide without losing history |
| `Intl.NumberFormat("en-IN")` | `formatMoney` | ₹ symbol + lakh/crore grouping |

---

## 7. Interview answers

| Question | Answer |
|---|---|
| How do you compute balances? | Opening balance plus grouped sums of transactions per account and type, computed with Decimal math. Never stored, so it can't drift |
| Why `groupBy` instead of loading all transactions? | The DB aggregates; the app receives a few rows instead of thousands |
| How do you stop users editing others' records? | Every write uses `where: { id, userId }` and checks the affected count; reads use `findFirst` with both and return 404 |
| Why can't some accounts be deleted? | `onDelete: Restrict` protects transaction history; the UI offers archive (soft delete) instead |
| How does the list refresh after a change? | `revalidatePath` in the Server Action invalidates the cached page |
| Why a route-group layout? | One auth check and shared navigation for all app pages, separate from the auth pages' layout |
| Why convert Decimal to string before passing to the form? | Props crossing to Client Components must be serializable plain values |
