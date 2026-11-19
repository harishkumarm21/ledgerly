# Ledgerly so far: Days 1–2

**Labels:**
- 🔑 **MUST UNDERSTAND**: interviewers ask about it, and later days build on it
- 👀 **KNOW IT EXISTS**: recognise it, no need to explain it deeply
- ⏭️ **SKIP**: setup noise, not worth your memory

---

## The big picture (one diagram)
```
            YOU WRITE                    PRISMA DOES                    RESULT
schema.prisma (tables) ──migrate dev──► SQL file ──apply──► Neon Postgres tables
        │
        └───────────generate─────────► typed client ──► lib/prisma.ts ──► your code
                                                         (one shared copy)   prisma.user.count()
```
**If you can explain this diagram, Day 1 is understood.**

---

## Day 1: Setup

| # | What | Label | One-line meaning | Self-check |
|---|---|---|---|---|
| 1.1 | shadcn/ui | 👀 | Copies UI component code into your project; you own it | Where does `<Button>` live? |
| 1.2 | Neon + `.env` | 🔑 | Hosted Postgres; the connection string is a **secret**, never committed | Why is `.env` in `.gitignore`? |
| 1.3 | Prisma + `schema.prisma` | 🔑 | ORM: describe tables in one file → Prisma writes SQL and a typed client | What does `@unique` / `?` / `@default` do? |
| 1.4 | Migrations | 🔑 | Versioned SQL files, committed to git, applied in order everywhere | Why not change the prod DB by hand? |
| 1.5 | Client singleton | 🔑 | One shared Prisma client, because hot reload would otherwise open endless DB connections | Why `globalThis`? |
| — | Package list, `prisma.config.ts`, `postinstall` | ⏭️ | Setup, done once | — |

---

## Day 2: Data model

### Tables
```
users ─┬─< accounts ──┬─< transactions (from)
       │              └─< transactions (to, transfers only)
       ├─< categories ─┬─< transactions (SetNull)
       │               └─< budgets      (Cascade)
       ├─< transactions
       └─< budgets
```

| # | Table | Label | The ONE idea it taught |
|---|---|---|---|
| 2.1 | `accounts` | 🔑 | **1-to-many relation**: the child stores `userId` (FK). **Money = Decimal, never Float** |
| 2.2 | `categories` | 🔑 | **Composite unique**: `[userId, name, type]` |
| 2.3 | `transactions` | 🔑🔑 | **onDelete choices** (Cascade / Restrict / SetNull) + **two relations to the same table** need names |
| 2.4 | `budgets` | 🔑 | Month stored as **1st-of-month date**; computed values (spent) are **not stored** |
| 2.5 | `seed.ts` | 👀 | Fake test data, **idempotent** (safe to re-run) |

### The 6 rules behind every decision 🔑
```
1. Every row belongs to a user      → userId on every table
2. Money                            → Decimal(12,2)
3. Derived values (balance, spent)  → compute with SUM, don't store
4. Deleting parent:
   Cascade  → children useless without parent  (user → everything)
   Restrict → block delete, history matters     (account with transactions)
   SetNull  → keep child, clear link            (category → transactions)
5. Uniqueness across columns        → @@unique([a, b, c])
6. Columns used in WHERE            → @@index
```

### Error lessons 🔑
| Error | Meaning |
|---|---|
| Studio "delete ... returning" failed | FK **Restrict** working as designed. Postgres 23503 = Prisma `P2003` |
| `Property 'budget' does not exist` / `never` | Stale client → **Prisma 7: run `generate` after every `migrate dev`** |
| Wrong migration | Pushed → new fix migration. Local only → delete + `migrate reset` |

### ⏭️ Don't memorise
`@db.Date` syntax details · `cuid()` internals · seed data values · `color`/`icon` fields · exact CLI flags (look them up)

---

## Commands you'll actually use 🔑
```bash
npx prisma migrate dev --name <change>   # schema change → SQL → DB
npx prisma generate                      # refresh types (ALWAYS after migrate)
npx prisma studio                        # look at data
npx prisma db seed                       # reset demo data
npx prisma migrate reset                 # wipe dev DB (dev only!)
```

---

## Your self-check (2 minutes, no writing needed)
Try answering each one out loud. **Any you can't answer, revisit that increment** before Day 3:

1. What's the difference between `migrate dev` and `generate`? → **1.4 / 1.5**
2. Why does `accounts` have a `userId` column but `users` has no `accountId`? → **2.1**
3. Why `Decimal` and not `Float` for money? → **2.1**
4. Delete a category: what happens to its transactions? To its budgets? Why the difference? → **2.3 / 2.4**
5. Why is there no `balance` column? → **2.1**
6. Why can't you delete an account that has transactions, and what does the app do instead? → **2.3**
