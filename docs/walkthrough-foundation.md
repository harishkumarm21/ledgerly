# Walkthrough: Foundation (Days 1–2)

Project setup, database, Prisma schema, migrations and seed, explained line by line from your own files.
Read this **before** `walkthrough-register.md`: register is built on top of everything here.

---

## 0. The map

```
ledgerly/
├── .env                      ← secret: DATABASE_URL (never committed)
├── .gitignore                ← what git must NOT track
├── package.json              ← dependencies + scripts (dev, build, postinstall)
├── tsconfig.json             ← TypeScript settings + "@/..." alias
├── next.config.ts            ← Next.js settings
├── components.json           ← shadcn settings
├── prisma7.config.ts         ← Prisma 7 settings (see issue #1 in section 11)
├── prisma/
│   ├── schema.prisma         ← YOUR TABLES, described in Prisma language
│   ├── migrations/           ← SQL history, one folder per change (committed)
│   └── seed.ts               ← fake demo data
└── src/
    ├── app/                  ← routes: every folder = URL segment
    │   ├── layout.tsx        ← HTML shell around every page
    │   ├── globals.css       ← Tailwind + shadcn theme colors
    │   └── page.tsx          ← "/" (currently the DB test)
    ├── components/ui/        ← shadcn components (your code now)
    ├── generated/prisma/     ← typed DB client, built by `prisma generate` (not committed)
    └── lib/prisma.ts         ← the ONE shared DB client
```

**The big picture in one line:**
```
schema.prisma ──migrate dev──► SQL in migrations/ ──► tables in Neon
      └──────────generate────► src/generated/prisma ──► lib/prisma.ts ──► your code
```

---

## 1. Next.js project basics

### `tsconfig.json` (the parts that matter)
```json
"strict": true,
```
- Turns on all strict type checks (e.g. you can't use a value that might be `undefined` without checking). This is why TypeScript complains so often, and it's catching real bugs.

```json
"paths": { "@/*": ["./src/*"] }
```
- **Path alias**: `import { prisma } from "@/lib/prisma"` means `src/lib/prisma`. There's no `../../../`, and the import works from any folder.

### `src/app/layout.tsx`
```tsx
import type { Metadata } from "next";
```
- `import type` imports **only a type**, so nothing is added to the JavaScript output.

```tsx
import { Geist, Geist_Mono } from "next/font/google";
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
```
- Next.js downloads the font at **build time** and serves it from your own domain: no layout shift and no request to Google from the user's browser.
- `variable` exposes it as a CSS variable that Tailwind uses.

```tsx
import "./globals.css";
```
- Global styles: Tailwind and shadcn's color variables. Imported once here, they apply everywhere.

```tsx
export const metadata: Metadata = { title: "Create Next App", ... };
```
- Sets `<title>` and `<meta description>` for SEO. **Still the default text**, so fix it (section 11).

```tsx
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
```
- The **root layout** wraps every page. `children` is whichever page matches the URL.
- `LayoutProps<"/">`: a type Next.js generates for you, describing the layout's props.
- `lang="en"` helps screen readers and search engines.

### How routing works (App Router)
```
src/app/page.tsx                       → /
src/app/(auth)/register/page.tsx       → /register     ( (auth) not in URL )
src/app/(auth)/login/page.tsx          → /login
src/app/dashboard/page.tsx             → /dashboard    (Day 5)
```
- A folder is a URL segment. `page.tsx` makes it a visible route. `layout.tsx` wraps the routes below it.
- Files are **Server Components by default**. Add `"use client"` only when you need state or events.

---

## 2. shadcn/ui

### `components.json`
- shadcn's settings: which style preset (Nova), where components go (`src/components/ui`), and the base library (Radix).

### `src/components/ui/button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`
- `npx shadcn add button` **copied** this source code into your project. It isn't hidden in `node_modules`. You own it and can edit it.
- Built on **Radix UI** primitives, so keyboard navigation and screen-reader support are built in.
- Variants use `cva()` (class-variance-authority): `<Button variant="outline">` picks a set of Tailwind classes.

### `src/lib/utils.ts`: `cn()`
- `cn("px-2", isActive && "bg-black")` merges class names and resolves Tailwind conflicts (`px-2 px-4` → `px-4`). Every shadcn component uses it.

---

## 3. Secrets: `.env` and `.gitignore`

### `.env`
```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=verify-full&channel_binding=require"
```
| Part | Meaning |
|---|---|
| `postgresql://` | The protocol/driver |
| `USER:PASSWORD` | Database login. **This is why the file is secret** |
| `HOST` | Neon's server address |
| `/DB` | Database name (`neondb`) |
| `sslmode=verify-full` | Encrypt **and** verify the server's certificate (protects against man-in-the-middle attacks) |
| `channel_binding=require` | Extra protection that ties the login to the encrypted connection |

- No `NEXT_PUBLIC_` prefix, so the value **never** reaches the browser.
- `.env` is read only when the dev server **starts**: change it → restart.

### `.gitignore` (the lines that matter)
```
/node_modules            ← reinstalled from package.json, huge
/.next/                  ← build cache, rebuilt automatically
.env*                    ← ALL env files: .env, .env.local... (secrets)
*.tsbuildinfo            ← TypeScript cache
/src/generated/prisma    ← rebuilt by `prisma generate`
```
- **Rule:** never commit what can be regenerated, and never commit secrets.

---

## 4. Prisma config: `prisma7.config.ts`

```ts
import "dotenv/config";
```
- Loads `.env` into `process.env`. The Prisma CLI runs outside Next.js, so it needs this to see `DATABASE_URL`.

```ts
import { defineConfig } from "prisma/config";
export default defineConfig({
```
- `defineConfig` only adds **type checking and autocomplete** for the settings object.

```ts
  schema: "prisma/schema.prisma",
```
- Where your tables are described.

```ts
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
```
- `path`: where migration SQL files are written.
- `seed`: the command `npx prisma db seed` runs. `tsx` executes TypeScript directly, with no build step.

```ts
  datasource: {
    url: process.env["DATABASE_URL"],
  },
```
- **Prisma 7 change:** the DB URL lives here, not in `schema.prisma`.

---

## 5. `prisma/schema.prisma`, line by line

### 5.1 Generator + datasource
```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}
```
- "Generate a TypeScript client, and write it to `src/generated/prisma`." The path is relative to the `prisma/` folder.

```prisma
datasource db {
  provider = "postgresql"
}
```
- "This schema targets PostgreSQL." This decides the SQL dialect Prisma writes.

### 5.2 Attribute cheat sheet
| Syntax | Meaning | SQL it becomes |
|---|---|---|
| `String` | Required text | `TEXT NOT NULL` |
| `String?` | Optional (nullable) | `TEXT` |
| `@id` | Primary key | `PRIMARY KEY` |
| `@default(cuid())` | Prisma generates an id in JS | (nothing in SQL) |
| `@default(now())` | Set on insert | `DEFAULT CURRENT_TIMESTAMP` |
| `@default(0)` / `@default("INR")` | Constant default | `DEFAULT 0` / `DEFAULT 'INR'` |
| `@updatedAt` | Prisma sets it on every update | (handled by Prisma) |
| `@unique` | No duplicates in this column | `UNIQUE INDEX` |
| `@@unique([a, b])` | No duplicate **combination** | `UNIQUE INDEX (a, b)` |
| `@@index([a])` | Faster `WHERE a = ...` | `INDEX (a)` |
| `@@map("users")` | Model name → table name | table `"users"` |
| `@db.Decimal(12, 2)` | Exact number, 12 digits, 2 after the point | `DECIMAL(12,2)` |
| `@db.Date` | Date only, no time | `DATE` |
| `Model[]` | "Many of these" (virtual, **no column**) | (nothing) |
| `@relation(fields, references)` | Foreign key | `FOREIGN KEY ... REFERENCES` |

### 5.3 `User`
```prisma
model User {
  id            String    @id @default(cuid())
```
- Primary key. `cuid()` makes ids like `clx1a2b3c...`, which are safe to generate anywhere and hard to guess (unlike 1, 2, 3).

```prisma
  name          String
  email         String    @unique
```
- `@unique` makes the **database** reject duplicate emails. The register action relies on this (error P2002).

```prisma
  passwordHash  String
```
- Only the bcrypt hash. The column name itself says "never the real password".

```prisma
  emailVerified DateTime?
```
- `null` = not verified yet. A date = when it was verified (Day 7). One column holds both the yes/no and the time.

```prisma
  currency      String    @default("INR")
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
```
- Standard audit columns: when the row was created and last changed.

```prisma
  accounts      Account[]
  categories    Category[]
  transactions  Transaction[]
  budgets       Budget[]
```
- **Virtual relation fields.** They create no columns, but let you write `prisma.user.findUnique({ include: { accounts: true } })` or nested creates.

```prisma
  @@map("users")
}
```
- Code says `prisma.user`, and the table is called `users` (the SQL naming convention).

### 5.4 `AccountType` enum + `Account`
```prisma
enum AccountType {
  BANK
  CASH
  CREDIT_CARD
  WALLET
}
```
- An **enum**: the column can only hold one of these values. The DB enforces it, and TypeScript gets the type `"BANK" | "CASH" | ...`.

```prisma
model Account {
  id             String      @id @default(cuid())
  name           String
  type           AccountType
  openingBalance Decimal     @default(0) @db.Decimal(12, 2)
```
- **Money is `Decimal`, never `Float`.** Floats are binary approximations: `0.1 + 0.2 = 0.30000000000000004`.
- `(12, 2)`: up to 9,999,999,999.99.
- There's no `balance` column: balance = `openingBalance` + incomes − expenses ± transfers, **calculated** when needed so it can never drift out of sync.

```prisma
  isArchived     Boolean     @default(false)
```
- **Soft delete**: hide the account instead of deleting it, so its transaction history stays intact.

```prisma
  userId String
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
```
- **The foreign key pair** (the most important pattern in the schema):
  - `userId`: the **real column**, storing the owner's id
  - `user`: the **virtual field** that tells Prisma "`userId` points at `User.id`"
  - `onDelete: Cascade`: deleting the user deletes their accounts

```prisma
  transactions Transaction[] @relation("FromAccount")
  transfersIn  Transaction[] @relation("ToAccount")
```
- `Transaction` points at `Account` **twice** (from and to). Relation **names** tell Prisma which list belongs to which link.

```prisma
  @@unique([userId, name])
  @@index([userId])
  @@map("accounts")
}
```
- `@@unique([userId, name])`: you can't have two accounts called "HDFC", but another user can.
- `@@index([userId])`: "show my accounts" (`WHERE userId = ?`) is fast even with millions of rows.

### 5.5 `CategoryType` enum + `Category`
```prisma
enum CategoryType {
  INCOME
  EXPENSE
}

model Category {
  id        String       @id @default(cuid())
  name      String
  type      CategoryType
  color     String       @default("#64748b")
  icon      String       @default("tag")
  createdAt DateTime     @default(now())
```
- `color` and `icon` are UI data (chart colors, Lucide icon names), stored as plain strings.

```prisma
  userId String
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  transactions Transaction[]
  budgets      Budget[]

  @@unique([userId, name, type])
  @@index([userId])
  @@map("categories")
}
```
- **Per-user** categories (each user gets their own copies at signup), so users can rename or delete them freely.
- `@@unique([userId, name, type])`: "Refund" can exist once as INCOME **and** once as EXPENSE.

### 5.6 `TransactionType` enum + `Transaction`
```prisma
model Transaction {
  id        String          @id @default(cuid())
  type      TransactionType
  amount    Decimal         @db.Decimal(12, 2)
```
- `amount` is **always positive**, and `type` gives the direction. Simpler than mixing signs.

```prisma
  date      DateTime        @db.Date
  note      String?
  createdAt DateTime        @default(now())
  updatedAt DateTime        @updatedAt
```
- `date`: the **business** date the user picks ("I paid on the 3rd"). `createdAt`: the **system** time the row was typed in. They're different things.

```prisma
  userId String
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
```
- `userId` is also stored on transactions (even though the account already knows its user), for fast "my transactions" queries and simple ownership checks.

```prisma
  accountId String
  account   Account @relation("FromAccount", fields: [accountId], references: [id], onDelete: Restrict)
```
- **Restrict**: the DB refuses to delete an account that still has transactions (Postgres error 23503 → Prisma P2003). The app will offer "Archive" instead.

```prisma
  toAccountId String?
  toAccount   Account? @relation("ToAccount", fields: [toAccountId], references: [id], onDelete: Restrict)
```
- Only filled for TRANSFER, so it's optional (`?`).

```prisma
  categoryId String?
  category   Category? @relation(fields: [categoryId], references: [id], onDelete: SetNull)
```
- Optional, because transfers have no category.
- **SetNull**: deleting "Food" keeps the transactions and just clears their category, because money history must survive.

```prisma
  @@index([userId, date])
  @@index([accountId])
  @@index([categoryId])
  @@map("transactions")
}
```
- `[userId, date]` is a **composite index** matching the main query: "my transactions, sorted by date".

### 5.7 `Budget`
```prisma
model Budget {
  id        String   @id @default(cuid())
  amount    Decimal  @db.Decimal(12, 2)
  month     DateTime @db.Date
```
- A month is stored as its **first day** (`2026-11-01`), which makes range checks easy: `date >= month AND date < nextMonth`.

```prisma
  categoryId String
  category   Category @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  @@unique([userId, categoryId, month])
  @@index([userId, month])
  @@map("budgets")
}
```
- **Cascade** here, but **SetNull** on transactions, for the same category. A budget without its category is meaningless; a transaction without its category is still history.
- One budget per category per month. There's no `spent` column: it's a SUM of transactions.

### 5.8 The full relationship diagram
```
users ─┬─< accounts ──┬─< transactions (accountId,  Restrict)
       │              └─< transactions (toAccountId, Restrict)
       ├─< categories ─┬─< transactions (categoryId, SetNull)
       │               └─< budgets      (categoryId, Cascade)
       ├─< transactions (userId, Cascade)
       └─< budgets      (userId, Cascade)

─<  = "one to many"
```

---

## 6. Migrations

### What's in `prisma/migrations/`
```
20261110152518_init_users/migration.sql
20261111031326_add_accounts/migration.sql
20261112153955_add_categories/migration.sql
20261113025935_add_transactions/migration.sql
20261113030949_fix_transactions/migration.sql   ← your "fix forward"
20261113033030_add_budgets/migration.sql
migration_lock.toml                             ← records "postgresql"; don't edit
```
- The folder name = **timestamp + name**, so they always run in order.
- Each folder = **one schema change**, as real SQL. They're committed to git so every database (yours, a teammate's, production) ends up identical.

### Reading `init_users/migration.sql`
```sql
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" TIMESTAMP(3),                         -- DateTime? → no NOT NULL
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,                    -- @updatedAt: Prisma fills it
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")            -- @id
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email"); -- @unique
```
- `TIMESTAMP(3)` = date and time with millisecond precision.

### Your `fix_transactions` migration
```sql
ALTER TABLE "transactions" ALTER COLUMN "toAccountId" DROP NOT NULL,
ALTER COLUMN "categoryId" DROP NOT NULL;
```
- In the first transactions migration, these two columns were created as **required**. You made them optional (`String?`) and Prisma wrote only the **difference**. This is the professional "fix forward" approach: never edit an applied migration; add a new one.

### Commands
| Command | What it does | When |
|---|---|---|
| `npx prisma migrate dev --name x` | Compares schema vs DB → writes SQL → applies it | Every schema change (dev) |
| `npx prisma generate` | Rebuilds the typed client | **Always after `migrate dev`** (Prisma 7 doesn't do it automatically) |
| `npx prisma migrate deploy` | Applies existing migrations only | Production / CI |
| `npx prisma migrate reset` | Drops everything, re-applies all migrations | Dev only, wipes data |
| `npx prisma studio` | Visual table browser | Look at or edit data |
| `npx prisma db seed` | Runs `seed.ts` | Load demo data |

The table **`_prisma_migrations`** in Neon records which migrations have been applied. That's how `migrate dev` knows what's new.

---

## 7. `prisma generate` and `src/generated/prisma/`

- Reads `schema.prisma` and writes TypeScript: a `PrismaClient` class, one file per model (`models/User.ts`…) and the enums.
- That's where autocomplete comes from: `prisma.user.` → `create`, `findMany`, `count`…
- **Stale client symptom:** `Property 'budget' does not exist on PrismaClient` or `include: never`. Fix: `npx prisma generate`, then restart the TS server in VS Code.
- Never edit these files by hand. They're overwritten on every generate.

---

## 8. `src/lib/prisma.ts`, line by line

```ts
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
```
- `PrismaClient`: your generated, typed client.
- `PrismaPg`: Prisma 7's **driver adapter**. Prisma talks to Postgres through the standard `pg` Node driver.

```ts
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
```
- `globalThis` is the global object (it survives hot reloads in dev).
- `as unknown as {...}` tells TypeScript "treat it as an object that may have a `prisma` property". The double cast is needed because TypeScript won't convert directly between unrelated types.

```ts
function createClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}
```
- Builds a client connected to Neon through the adapter. Each client holds a **pool** of DB connections.

```ts
export const prisma = globalForPrisma.prisma ?? createClient();
```
- `??` means "use the existing client if there is one; otherwise create one".

```ts
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```
- In dev, save it globally so the next hot reload reuses it.
- **Why:** without this, every file save would create a new client and a new connection pool, until Neon refuses connections ("too many clients").
- Production has no hot reload, so no caching is needed.

---

## 9. `src/app/page.tsx` (temporary DB test)

```tsx
import { prisma } from "@/lib/prisma";

export default async function Home() {
  const count = await prisma.user.count();
```
- A Server Component can be `async` and query the DB **directly**. No API route, no `fetch`, and `DATABASE_URL` never reaches the browser.
- `prisma.user.count()` → `SELECT COUNT(*) FROM "users"`.

```tsx
  return (
    <main className="flex flex-col min-h-screen items-center justify-center gap-3">
      <p className="text-xl">Ledgerly DB ✅ users: {count}</p>
    </main>
  );
}
```
- `{count}` inserts a JS value into JSX. The result is plain HTML sent to the browser.
- This page gets replaced by a real landing page later.

---

## 10. `prisma/seed.ts` (📋 dev tool: know the 4 ideas)

```ts
import "dotenv/config";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
```
- A standalone script runs outside Next.js, so it loads `.env` itself and creates its own client (it doesn't import `lib/prisma.ts`).
- `!` is the **non-null assertion**: "I promise this isn't undefined."

```ts
function daysAgo(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return d; }
function firstOfMonth(date = new Date()) { return new Date(Date.UTC(date.getFullYear(), date.getMonth(), 1)); }
```
- Helpers for realistic dates. `date = new Date()` is a **default parameter**.

**Idea 1: idempotent (safe to re-run)**
```ts
await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
```
- Delete the old demo user first. **Cascade** removes their accounts, categories, transactions and budgets automatically.

**Idea 2: nested write**
```ts
const user = await prisma.user.create({
  data: { name, email, passwordHash: await bcrypt.hash("password123", 10),
          accounts: { create: [...] }, categories: { create: [...] } },
  include: { accounts: true, categories: true },
});
```
- Creates the user, 3 accounts and 7 categories in **one transaction**.
- `include` returns the created children too, so we know their ids.

**Idea 3: lookup maps**
```ts
const acc = Object.fromEntries(user.accounts.map((a) => [a.name, a.id]));
// { "HDFC Savings": "clx...", "Cash": "clx...", ... }
```
- `map` → `[name, id]` pairs → `Object.fromEntries` → an object. Now `acc["Cash"]` gives the id without hard-coding.

**Idea 4: bulk insert**
```ts
await prisma.transaction.createMany({ data: transactions });
```
- **One** SQL INSERT for all 67 rows, which is much faster than 67 separate `create` calls. (`createMany` can't do nested relations, which is why ids were looked up first.)

```ts
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
```
- `process.exit(1)`: a non-zero exit code tells the terminal or CI that it failed.
- `$disconnect()` closes the DB connections so the script can end.

---

## 11. Issues found in your files

| # | File | Problem | Fix |
|---|---|---|---|
| 1 | `prisma7.config.ts` | Prisma looks for **`prisma.config.ts`** by default. With another name it may be ignored, and then the CLI can't find `DATABASE_URL` or the seed command | Rename the file to `prisma.config.ts`, then run `npx prisma migrate status` → it should say "Database schema is up to date" |
| 2 | `src/app/layout.tsx` | `title: "Create Next App"` is still the template text | `title: "Ledgerly"`, `description: "Personal finance manager"` |
| 3 | `prisma/schema.prisma` lines 1–4 | Template comments | Delete them (optional) |
| 4 | Root folder | `.agents`, `.claude`, `.windsurf`, `skills-lock.json` come from AI-tool setup prompts | Not harmful. Add them to `.gitignore` if you don't want them on GitHub |

---

## 12. Concepts table

| Concept | Where | One line |
|---|---|---|
| ORM | Prisma | Write code (`prisma.user.create`), get SQL |
| Migration | `prisma/migrations` | Versioned SQL schema change, committed to git |
| Primary key | `@id` | Unique id of a row |
| Foreign key | `userId` + `@relation` | A column pointing at another table's id |
| One-to-many | `User` → `Account[]` | One parent, many children; the child holds the FK |
| Unique constraint | `@unique`, `@@unique` | The DB rejects duplicates (race-proof) |
| Index | `@@index` | Speeds up lookups on those columns |
| Enum | `AccountType` | A fixed set of allowed values |
| Cascade / Restrict / SetNull | `onDelete` | What happens to children when the parent is deleted |
| Decimal for money | `@db.Decimal(12,2)` | Exact; floats round |
| Derived data | balance, spent | Calculate, don't store |
| Soft delete | `isArchived` | Hide instead of deleting |
| Singleton | `lib/prisma.ts` | One shared client → no connection leaks |
| Driver adapter | `PrismaPg` | How Prisma 7 connects to Postgres |
| Seed | `seed.ts` | Repeatable demo data |
| Idempotent | `deleteMany` first | Running twice = same result |

---

## 13. Interview answers

**"Walk me through your database design."**
> "Five tables: users, accounts, categories, transactions and budgets. Every row has a userId, so data is isolated per user. Money is stored as Decimal(12,2), never float. Transactions have one type column (income, expense or transfer) with a positive amount; transfers point at two accounts using named relations. Delete rules depend on the data: user deletion cascades, an account with transactions can't be deleted (Restrict), so the user archives it, and deleting a category keeps the transactions but clears the link (SetNull). Balances and budget 'spent' are computed, not stored, so they can't drift. Composite indexes match the main queries, such as userId plus date."

**"How do you manage schema changes?"**
> "With Prisma migrations. I change schema.prisma, `migrate dev` generates the SQL diff, which I review and commit. Production runs `migrate deploy`. Applied migrations are never edited; mistakes get a new corrective migration."

**"Why a singleton Prisma client?"**
> "Each client opens a connection pool. In development, hot reload re-executes modules, so without caching the client on globalThis you'd open new pools until the database refuses connections."
