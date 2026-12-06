# Recurring Transactions Cheat Sheet

## 1. Files

```
prisma/schema.prisma            RecurringRule + Frequency enum · Transaction.recurringRuleId + @@unique([recurringRuleId, date])
src/lib/recurrence.ts           nextOccurrence · dueDates          (pure date math, no DB → testable)
src/lib/recurring.ts            processDueRules(userId?)           (the job)
src/lib/data/references.ts      checkReferences (shared by transactions + recurring)
src/app/api/cron/recurring/route.ts   GET, protected by CRON_SECRET
vercel.json                     cron: daily 00:30 UTC (06:00 IST)
src/app/(app)/recurring/        page · form · pause/resume/delete · "Run now"
```

## 2. How it runs

```
Vercel Cron (daily) ─► GET /api/cron/recurring  (Authorization: Bearer CRON_SECRET)
"Run now" button   ─► runRecurringNow()          (only this user's rules)
Create rule        ─► processDueRules(user)      (start date ≤ today → created now)
                             │
processDueRules:  rules where isActive AND nextDate ≤ today
  per rule:  dueDates(nextDate → today)   e.g. Sep 5, Oct 5, Nov 5, Dec 5 (missed runs caught up, max 60)
             $transaction [
               transaction.createMany(dates…, skipDuplicates)   ← unique (ruleId, date)
               rule.update(nextDate = next, lastRunAt, isActive=false if past endDate)
             ]
```

## 3. The 4 hard problems

| Problem | Solution |
|---|---|
| Cron runs twice / overlaps | `@@unique([recurringRuleId, date])` + `skipDuplicates` → **idempotent** |
| "Every 31st" in short months | `anchorDay` stored once: Jan 31 → Feb 28 → Mar 31 (no drift to the 28th) |
| Server was down for days | `dueDates` catches up every missed date, capped at 60 |
| Anyone calling the cron URL | Secret in the `Authorization` header; 401 otherwise |

| Also | |
|---|---|
| Insert + advance `nextDate` in one transaction | Never "created but not advanced" (or the reverse) |
| Delete rule keeps its transactions | `recurringRuleId` → `onDelete: SetNull` |
| Account/category deleted | Rule goes too (`Cascade`) |
| Date math in a pure module | Unit-testable without a database |

## 4. Interview answers

| Question | Answer |
|---|---|
| How do scheduled jobs work on serverless? | No long-running process: Vercel Cron calls a protected route on a schedule; the route does the work and exits |
| What if the job runs twice? | It's idempotent: a unique constraint on (rule, date) plus `skipDuplicates` means the second run inserts nothing |
| How do you handle the 31st? | Store the anchor day; each month uses min(anchorDay, days in month) |
| What if the server misses days? | Each rule stores `nextDate`; the job generates every date from there up to today |
| How is the cron endpoint secured? | A shared secret checked in the Authorization header, validated as an env var at startup |
| Why separate `recurrence.ts`? | Pure functions are easy to unit test; the DB layer just applies their results |
