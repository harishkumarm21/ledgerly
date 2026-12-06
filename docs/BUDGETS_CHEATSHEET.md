# Budgets Cheat Sheet

## 1. Files

```
src/lib/
├── dates.ts               currentMonthString · monthStart · addMonths · formatMonth
├── validations/budget.ts  parseMonth (?month=) · createBudgetSchema · budgetAmountSchema
└── data/budgets.ts        getBudgetsForMonth (spent, %, status) · getUnbudgetedCategories

src/app/(app)/budgets/
├── page.tsx         month switcher · total progress · rows · add form
├── budget-row.tsx   progress bar · inline edit limit · delete
├── budget-form.tsx  category (only ones without a budget) + limit
├── copy-button.tsx  copy last month's budgets
└── actions.ts       createBudget · updateBudgetAmount · deleteBudget · copyPreviousMonth
```

## 2. Data flow

```
/budgets?month=2026-12
  parseMonth → "2026-12" (invalid → current month)
  budgets   where { userId, month: 2026-12-01 }
  spent     groupBy categoryId, type EXPENSE, date ≥ 2026-12-01 AND < 2027-01-01 → SUM(amount)
  per row   percent = spent / amount × 100
            status  = > 100 "over" · ≥ 80 "warning" · else "ok"
```

| Rule | Why |
|---|---|
| Month stored as the 1st (`@db.Date`) | Exact match lookups + easy ranges |
| Range `gte start, lt nextStart` | Half-open interval: no "last day" edge cases (28/30/31) |
| Spent is computed | Never out of sync with transactions |
| One `groupBy` for all categories | Not one query per budget (avoids N+1) |
| Only EXPENSE categories | Checked in `createBudget` (and offered by the form) |
| One budget per category per month | `@@unique([userId, categoryId, month])` → P2002 → field error |

## 3. New patterns

| Pattern | Code |
|---|---|
| Relation filter "has no budget this month" | `budgets: { none: { month } }` |
| Bulk copy, ignore existing | `createMany({ data, skipDuplicates: true })` → `ON CONFLICT DO NOTHING` |
| Decimal math | `spent.div(amount).times(100).toNumber()` |
| Month in the URL | `?month=2026-12` → prev/next are plain links |
| Inline edit | local `editing` state + `useTransition` + plain action `updateBudgetAmount(id, value)` |
| Validate in a plain action | `budgetAmountSchema.safeParse(raw)` (not every action needs `createAction`) |
| Reset a form on month change | `<BudgetForm key={month} />` → new key = fresh component |
| Accessible progress | `role="progressbar"` + `aria-valuenow/min/max` |
| Status → style maps | `const BAR = { ok: "...", warning: "...", over: "..." }` |

## 4. Interview answers

| Question | Answer |
|---|---|
| How is "spent" calculated? | One `groupBy` of expense transactions by category, between the month's start and the next month's start, matched to each budget |
| Why a half-open date range? | `< next month` covers every day regardless of month length or time-of-day |
| How do you avoid N+1 queries? | Fetch all budgets, then one grouped sum with `categoryId in [...]`, joined in memory |
| What does "copy last month" do when some exist? | `createMany` with `skipDuplicates`; the unique constraint decides, so it's safe to run twice |
| Where's the 80%/100% logic? | In the data layer, so every page shows the same status |
