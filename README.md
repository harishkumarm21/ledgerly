# Ledgerly

A full-stack personal finance manager: accounts, transactions, budgets, recurring payments and reports, with **authentication built from scratch**.

**Live demo:** https://YOUR-APP.vercel.app · demo login `demo@ledgerly.dev` / `password123`

![CI](https://github.com/YOUR-USERNAME/ledgerly/actions/workflows/ci.yml/badge.svg)

---

## Features

| Area | What it does |
|---|---|
| **Auth** | Register, email verification, login, logout, forgot/reset password, change password, sign out other devices, delete account |
| **Accounts** | Bank / cash / card / wallet, live balances computed from transactions, net worth, archive |
| **Transactions** | Income, expenses and transfers; search, filters and pagination kept in the URL; totals that follow the filters |
| **Categories** | Income/expense categories with colour and icon; safe delete (history kept) |
| **Budgets** | Monthly limit per category, progress with 80% / over-budget warnings, copy last month |
| **Recurring** | Weekly / monthly / yearly rules (rent, salary), daily cron, catches up missed dates, idempotent |
| **Dashboard** | Net worth, monthly income/spend/savings, 6-month chart, spending by category, budget alerts |
| **CSV** | Export the filtered list; import with full validation (all-or-nothing, row-level errors) |
| **Settings** | Profile, currency, password, active devices |

## Tech stack

Next.js 16 (App Router, Server Components, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 + shadcn/ui · PostgreSQL (Neon) · Prisma 7 · Zod 4 · Resend · Vitest · GitHub Actions · Vercel (hosting + cron)

## Architecture

```
Browser
  │  forms → Server Actions (POST)      links / GET forms → Server Components
  ▼
proxy.ts            fast check: session cookie present?
(app)/layout.tsx    requireUser() → sidebar + header
page.tsx            requireUser() → lib/data/* (queries scoped by userId)
actions.ts          createAction(name, Zod schema, handler)
                      → validation → handler → AppError / Prisma error mapping → structured logs
lib/                auth · data · validations · csv · recurrence · email · logger · env
Prisma 7 → PostgreSQL (Neon)
Vercel Cron → /api/cron/recurring (daily)
```

## Security highlights

- **Passwords:** bcrypt (cost 10); a constant-time dummy hash for unknown emails; the same error for unknown email and wrong password.
- **Sessions:** 32-byte random token in an `HttpOnly`, `SameSite=Lax`, `Secure` cookie; only its SHA-256 hash is stored; revocable per device.
- **Email links:** single-use, typed, expiring tokens (hash stored); reset revokes all sessions; `no-referrer` on the reset page.
- **Rate limiting:** login, password reset, re-authentication, emails and imports (Postgres-backed, works across serverless instances).
- **Authorization:** every query is scoped by `userId`; ids posted from forms are ownership-checked; writes use `where: { id, userId }`.
- **Input:** Zod validation on the server for every action, URL parameter and CSV row; validated env at startup.
- **Other:** CSV formula-injection guard, parameterised raw SQL, cron endpoint protected by a secret, server-only modules.

## Data model

```
users ─┬─< sessions · one_time_tokens
       ├─< accounts ──┬─< transactions (from / to)
       ├─< categories ┼─< budgets
       └─< recurring_rules ─< transactions (generated)
```
Money is `Decimal(12,2)`; balances and "spent" are computed, never stored.

## Run locally

```bash
git clone https://github.com/YOUR-USERNAME/ledgerly.git
cd ledgerly
npm install
cp .env.example .env          # then fill in DATABASE_URL
npx prisma migrate dev
npx prisma db seed            # demo user + sample data
npm run dev                   # http://localhost:3000
```
Without `RESEND_API_KEY`, emails (verification, reset) are printed in the terminal.

### Environment variables

| Name | Required | Example |
|---|---|---|
| `DATABASE_URL` | yes | `postgresql://user:pass@host/db?sslmode=verify-full` |
| `APP_URL` | yes | `http://localhost:3000` |
| `RESEND_API_KEY` | no | `re_...` (otherwise emails print to the terminal) |
| `EMAIL_FROM` | no | `Ledgerly <noreply@yourdomain.com>` |
| `CRON_SECRET` | production | 32+ random characters |

### Scripts

| Command | Does |
|---|---|
| `npm run dev` | Dev server |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | Route types + `tsc` |
| `npm run build` | `prisma migrate deploy` + production build |

## Project structure

```
src/
├── app/(auth)/     login · register · forgot-password · reset-password · logout
├── app/(app)/      dashboard · accounts · transactions · categories · budgets · recurring · settings
├── app/api/cron/   recurring job
├── components/     form fields, nav, chart, shadcn/ui
└── lib/            auth · data · validations · csv · recurrence · dates · money · email · logger · env
prisma/             schema · migrations · seed
tests/              csv · recurrence · validations
docs/               cheat sheets per module
```

## Documentation

`docs/` has a cheat sheet per module (auth, accounts, transactions, budgets, recurring, CSV, dashboard, settings) with flows, decisions and interview Q&A.
