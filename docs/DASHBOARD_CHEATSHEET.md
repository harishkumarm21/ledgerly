# Dashboard Cheat Sheet

## 1. Files

```
src/lib/data/dashboard.ts            getMonthlyTotals ($queryRaw) · getSpendingByCategory · getRecentTransactions
src/components/charts/monthly-chart.tsx  grouped bars, hover tooltip, legend, table view (no chart library)
src/app/(app)/dashboard/page.tsx     stat tiles · budget alerts · chart · category bars · recent list
```

## 2. Page = 5 queries in parallel

```
Promise.all([
  getAccountsWithBalances   → net worth
  getMonthlyTotals(6)       → chart + this month's income/expense/saved
  getSpendingByCategory     → ranked bars (top 5 + "Other")
  getRecentTransactions(5)  → list
  getBudgetsForMonth        → alerts (status ≠ ok)
])
```

## 3. Raw SQL (the one place Prisma's API isn't enough)

```ts
prisma.$queryRaw<{ month: string; type: string; total: string }[]>`
  SELECT to_char(date_trunc('month', "date"), 'YYYY-MM') AS month,
         "type"::text AS type, SUM("amount")::text AS total
  FROM "transactions"
  WHERE "userId" = ${userId} AND "type" IN ('INCOME','EXPENSE') AND "date" >= ${from}
  GROUP BY 1, 2
`;
```

| Point | Why |
|---|---|
| `groupBy` can't group by "month of a date" | `date_trunc('month', date)` in SQL |
| Tagged template `` $queryRaw`...${x}` `` | Values become `$1, $2` parameters → **no SQL injection** |
| ❌ `$queryRawUnsafe("... " + userId)` | String concatenation = injection risk |
| `SUM(...)::text` → `new Prisma.Decimal(text)` | Exact money, no float conversion in the driver |
| Fill missing months with 0 | SQL returns only months that have rows |

## 4. Chart decisions

| Decision | Why |
|---|---|
| Headline numbers as **stat tiles** | A single number doesn't need a chart |
| Monthly income vs expense = **grouped bars** | Comparing two magnitudes per month |
| Spending by category = **sorted horizontal bars**, one hue | A ranked list of magnitudes; category colour only as an identity dot |
| Income blue / expense orange, not green / red | Green/red are reserved for status (good/bad); this is identity |
| Palette validated for colour blindness (light + dark) | Computed with a validator, not guessed |
| Legend always shown | 2 series → identity is never colour-only |
| Hover/focus tooltip, whole column is the hit target | Easier than hitting a thin bar; keyboard works (`tabIndex`, `onFocus`) |
| "Show as table" | Every value readable without hover or colour |
| Top 5 + "Other" | No unlimited number of colours/rows |
| "Nice" axis max (63k → 80k) | Readable gridline labels |
| No chart library | Plain divs + Tailwind; nothing to install, fully server-rendered except hover |

## 5. Numbers

| Value | Formula |
|---|---|
| Net worth | Σ balances of active accounts |
| Saved this month | income − expense |
| Savings rate | saved ÷ income × 100 (shown as "no income yet" when income = 0) |
| Category share | category total ÷ month total × 100 |

## 6. Interview answers

| Question | Answer |
|---|---|
| How does the dashboard load fast? | It's a Server Component; five independent queries run in parallel with `Promise.all`, and only the chart's hover state ships as client JS |
| When do you use raw SQL with Prisma? | When the query API can't express it, like grouping by month; I use the tagged `$queryRaw` so inputs are parameterised |
| Why no chart library? | Two simple charts; plain HTML bars are lighter and server-rendered, with a small client component for hover |
| How is the chart accessible? | Legend, keyboard-focusable columns with aria-labels, a table view, and a colour-blind-validated palette |
| Why not store monthly totals? | They're derived from transactions; computing them keeps a single source of truth |
