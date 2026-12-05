# Walkthrough: Login, sessions, protection, logout, rate limiting (Day 4)

Your own files, explained in the order the code runs.
Read after `walkthrough-foundation.md` and `walkthrough-register.md`.

---

## 0. The map

```
BROWSER                                    SERVER
───────                                    ──────
/login  page.tsx  (redirects if already logged in)
  └─ login-form.tsx ("use client")
        │ submit → FormData
        ▼
                                           login/action.ts ("use server") = createAction(...)
                                             ├─ lib/rate-limit.ts      5/email, 20/IP per 15 min
                                             ├─ prisma.user.findUnique
                                             ├─ lib/auth/password.ts   verifyPassword (+ DUMMY_HASH)
                                             ├─ lib/auth/session.ts    createSession → DB row + cookie
                                             └─ redirect /dashboard
        ◄──── Set-Cookie: ledgerly_session=<token>; HttpOnly; SameSite=Lax

/dashboard (every request)
  proxy.ts            cookie exists?          no → /login?next=/dashboard
  dashboard/page.tsx  requireUser()           lib/auth/current-user.ts
                        └─ getSession()       sha256(cookie) → sessions row → expired?
                      queries where { userId: user.id }
  "Log out" form ───► logout/action.ts        deleteSession → row + cookie gone → /login
```

### The data
```
users 1 ───< sessions        { id, tokenHash @unique, expireAt, userAgent, userId }
rate_limits                  { key @id, count, resetAt }   (no user link, keyed by email/IP)
```

---

## 1. One login, step by step

```
 1. User submits email + password
 2. createAction: Zod loginSchema (email trimmed + lowercased, password required)
 3. Rate limit: login:email:<email> and login:ip:<ip>
      blocked → AppError RATE_LIMITED → "Too many attempts, try again in N minutes"
 4. findUnique user by email (only id + passwordHash)
 5. bcrypt compare: real hash, or DUMMY_HASH if no user (same time either way)
 6. wrong → AppError INVALID_CREDENTIALS → same message for both cases
 7. reset the email rate-limit counter
 8. createSession:
      token = 32 random bytes (base64url)
      DB    ← sha256(token), userId, expireAt (+30 days), userAgent
      cookie← token  (HttpOnly, SameSite=Lax, Secure in prod, path=/)
 9. redirect /dashboard → wrapper logs INFO "action ok" (redirect: true)
10. Browser stores the cookie and loads /dashboard, sending the cookie automatically
```

---

## 2. The concept: why sessions exist

HTTP is **stateless**: every request arrives with no memory of earlier ones. After login, the server needs proof on every request that "this is still Harish". That proof is the **session cookie**.

| Idea | What we do | Why |
|---|---|---|
| Token | 32 random bytes from `crypto.randomBytes` | Unguessable (2²⁵⁶ possibilities). `Math.random()` is predictable, so never use it for security |
| DB stores | `sha256(token)`, never the token | A database leak doesn't give attackers working cookies |
| Hash choice | SHA-256 (fast) | The token is already random, so slowness adds nothing. bcrypt is slow **because human passwords are weak** |
| Cookie flags | HttpOnly, SameSite=Lax, Secure, path=/ | HttpOnly: JS can't read it (XSS). Lax: not sent on cross-site POSTs (CSRF). Secure: HTTPS only. path=/: every page |
| Expiry | 30 days, in both the DB row and the cookie | Even a stolen cookie stops working eventually |
| Logout | Delete the row | Instant revocation. This is the main advantage over JWT |

### DB sessions vs JWT
| | DB session (Ledgerly) | JWT (MVP 1 via Supabase) |
|---|---|---|
| State lives in | A sessions table | The token itself (signed) |
| Revoke / logout | Delete the row → immediate | Can't easily revoke before expiry |
| Cost per request | 1 DB lookup (indexed) | Signature check only |
| Good for | Web apps, "log out everywhere" | Stateless APIs, many services |

---

## 3. File by file

### 3.1 `prisma/schema.prisma`: `Session` and `RateLimit`

```prisma
model Session {
  id        String   @id @default(cuid())
  tokenHash String   @unique
```
- Looked up **by hash on every request**. `@unique` both prevents duplicates and creates the index that makes the lookup instant.

```prisma
  expireAt  DateTime
  userAgent String?
  createdAt DateTime @default(now())
```
- `expireAt`: the server-side expiry. We never trust the cookie's own expiry alone.
- `userAgent`: browser/device info, for a future "active sessions" page.

```prisma
  userId String
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId])
  @@map("sessions")
}
```
- One user → many sessions (laptop + phone). Deleting a user deletes their sessions.
- `@@index([userId])`: fast "log out all my devices" later.

```prisma
model RateLimit {
  key     String   @id
  count   Int
  resetAt DateTime
  @@map("rate_limits")
}
```
- `key` is itself the primary key (`"login:email:a@b.com"`), so there's one row per key and no separate id is needed.
- `count`: attempts in the current window. `resetAt`: when the window ends.

---

### 3.2 `src/lib/auth/constants.ts`
```ts
export const SESSION_COOKIE = "ledgerly_session";
```
- On its own file so `proxy.ts` can import it **without** pulling in Prisma. The proxy runs on every request and should stay tiny.

---

### 3.3 `src/lib/auth/session.ts`

```ts
import "server-only";
```
- Build error if this is ever imported into browser code.

```ts
import { createHash, randomBytes } from "node:crypto";
```
- Node's built-in cryptography module. `node:` makes it explicit that it's a Node built-in, not an npm package.

```ts
import { cookies } from "next/headers";
import { cache } from "react";
```
- `cookies()`: read/write cookies on the server. It's **async**, so you always `await cookies()`.
- `cache()`: React's per-request memoisation.

```ts
const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
```
- Named constants instead of magic numbers. `DAY_MS` = 86,400,000 ms.

```ts
function generateToken() {
  return randomBytes(32).toString("base64url");
}
```
- `randomBytes(32)`: 32 bytes from the OS's secure random generator.
- `.toString("base64url")`: bytes → text that's safe in cookies and URLs (no `+`, `/`, `=`).
- Not exported: only this file creates tokens.

```ts
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
```
- A chain: create a SHA-256 hasher → feed it the token → output 64 hex characters.
- The same input always gives the same output, which is how we find the session again.

#### `createSession` (called by login)
```ts
export async function createSession(userId: string, userAgent?: string) {
  const token = generateToken();
  const expireAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
```
- `userAgent?: string`: an optional parameter.
- `Date.now()` is milliseconds since 1970; adding 30 days of ms gives the expiry moment.

```ts
  await prisma.session.create({
    data: { tokenHash: hashToken(token), expireAt, userId, userAgent },
  });
```
- The DB receives the **hash** only. `expireAt, userId, userAgent` is shorthand for `expireAt: expireAt`, etc.

```ts
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expireAt,
  });
}
```
- The browser receives the **raw token**.
- `secure` is off in dev only because `localhost` uses http. On Vercel it's on.
- `cookies().set` is only allowed in **Server Actions and Route Handlers**, not while rendering a page. That's why login (an action) can create a session, but a page can't refresh one.

#### `getSession` (called on every protected request)
```ts
export const getSession = cache(async () => {
```
- Wrapped in `cache()`: if the layout, page and header each call it during one request, the DB is queried **once**. The cache is cleared for the next request.

```ts
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
```
- `get()` returns `{ name, value }` or `undefined`, so `?.value` handles a missing cookie.
- No cookie → not logged in.

```ts
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: { select: { name: true, id: true, email: true, emailVerified: true, currency: true } },
    },
  });
```
- Hash the cookie value, then find the row with that hash.
- `include: { user: { select } }`: join the user in the **same query**, but load only safe columns. `passwordHash` never enters memory here.

```ts
  if (!session) return null;
```
- An unknown hash means a forged, edited or already-deleted token.

```ts
  if (session.expireAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session;
});
```
- Expired → clean up the row and treat the user as logged out.
- `.catch(() => {})`: if two requests try to delete the same expired row, the second would throw "not found", so we ignore it.

#### `deleteSession` (called by logout)
```ts
export async function deleteSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  cookieStore.delete(SESSION_COOKIE);
}
```
- `deleteMany`, not `delete`: it doesn't throw if the row is already gone, so logging out twice is harmless (**idempotent**).
- Delete both the row (server memory) and the cookie (browser memory).

---

### 3.4 `src/lib/auth/password.ts` (the addition)
```ts
export const DUMMY_HASH = bcrypt.hashSync("ledgerly-dummy-hash", SALT_ROUNDS);
```
- A real bcrypt hash, computed **once when the module loads** (`hashSync` blocks ~100 ms, but only at startup).
- Used when the email doesn't exist, so every login performs exactly one bcrypt compare.

---

### 3.5 `src/lib/rate-limit.ts`

```ts
type Result = { ok: true } | { ok: false; retryAfterMs: number };
```
- A discriminated union, the same idea as `ActionResult`. The caller must check `ok`.

```ts
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<Result> {
  const now = new Date();
  const row = await prisma.rateLimit.findUnique({ where: { key } });
```
- Generic and reusable: login uses it now, and register or forgot-password can use it later with other keys.

```ts
  if (!row || row.resetAt <= now) {
    const resetAt = new Date(now.getTime() + windowMs);
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, resetAt },
      update: { count: 1, resetAt },
    });
    return { ok: true };
  }
```
- No row, or the old window has ended → start a **new window** with this attempt as #1.
- `upsert` = update if it exists, otherwise create. One call covers both cases.

```ts
  if (row.count >= limit) {
    return { ok: false, retryAfterMs: row.resetAt.getTime() - now.getTime() };
  }
```
- Inside the window and already at the limit → blocked, with the time left.

```ts
  await prisma.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
  return { ok: true };
}
```
- `{ increment: 1 }` makes the **database** do `count = count + 1`, so two simultaneous requests can't overwrite each other's count.

```ts
export async function resetRateLimit(key: string) {
  await prisma.rateLimit.deleteMany({ where: { key } });
}
```
- Called after a successful login so earlier typos don't count against the user.

**Fixed window:** a counter that resets at `resetAt`. Simple and predictable. Other algorithms: sliding window (smoother), token bucket (allows bursts).

**Why the database, not a `Map` in memory:** on Vercel the app runs as many separate, short-lived instances. Each would have its own Map, and restarts would wipe it. The database is shared by all instances.

---

### 3.6 `src/app/(auth)/login/action.ts`

```ts
"use server";
```
- Exports are callable from the browser. Line 1, always.

```ts
const WINDOW_MS = 15 * 60 * 1000;
```
- 15 minutes in milliseconds.

```ts
export const login = createAction({
  name: "login",
  schema: loginSchema,
  handler: async ({ email, password }) => {
```
- The same skeleton as register: name for logs, schema for validation, handler for logic.

```ts
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
```
- `headers()`: read request headers (async, like `cookies()`).
- Behind Vercel's proxy, the client's real IP is the first entry of `x-forwarded-for` (`"client, proxy1, proxy2"`).
- On localhost the header may be missing → `"unknown"`.

```ts
    const byEmail = await rateLimit(`login:email:${email}`, 5, WINDOW_MS);
    const byIp = await rateLimit(`login:ip:${ip}`, 20, WINDOW_MS);
    const blocked = !byEmail.ok ? byEmail : !byIp.ok ? byIp : null;
```
- Two independent limits: per account (5) and per machine (20).
- Chained ternary: the first limit that failed, otherwise `null`.

```ts
    if (blocked) {
      const minutes = Math.ceil(blocked.retryAfterMs / 60000);
      throw new AppError("RATE_LIMITED", `Too many attempts, try again in ${minutes} minute(s)`);
    }
```
- Checked **before** the password, so blocked attempts don't even run bcrypt.
- `Math.ceil` rounds up, so "0.3 minutes" shows as "1 minute".
- `AppError` without a field → general error box in the form; the wrapper logs it at WARN.

```ts
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
```
- `findUnique` works because `email` is `@unique`. It returns one row or `null`.
- `select`: only the two columns needed.

```ts
    const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
```
- If `user` is null, `user?.passwordHash` is `undefined`, and `??` picks `DUMMY_HASH`.
- Either way bcrypt runs once, so the response time doesn't reveal whether the email exists.

```ts
    if (!user || !valid) {
      throw new AppError("INVALID_CREDENTIALS", "Invalid email or password");
    }
```
- One message for both failures. No field attached, so nothing hints whether the email or the password was wrong.

```ts
    await resetRateLimit(`login:email:${email}`);
    const userAgent = h.get("user-agent") ?? undefined;
    await createSession(user.id, userAgent);
    redirect(Routes.dashboard);
  },
});
```
- After the `if`, TypeScript knows `user` isn't null, so `user.id` is safe.
- `?? undefined` turns `null` (missing header) into `undefined`, which matches the optional parameter type.
- `redirect` throws; the wrapper logs success and hands it to Next.js.

---

### 3.7 `src/app/(auth)/login/login-form.tsx`

```tsx
const [state, formAction, pending] = useActionState(login, null);
```
- The same pattern as register.

```tsx
const [dismissed, setDismissed] = useState<typeof state>(null);
```
- Remembers **which result** the user has started correcting. `typeof state` reuses the type of `state`.

```tsx
const errors = state?.ok === false ? state.fieldErrors : undefined;
const generalError =
  state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;
```
- `generalError` shows only if: the action failed, the error isn't tied to a field, and the user hasn't started typing since this result.

```tsx
<form action={formAction} onChange={() => setDismissed(state)} className="space-y-4">
```
- **Event bubbling:** typing in any input fires `change`, which bubbles up to `<form>`. One handler covers all fields.
- A new submit returns a **new** object, so `state !== dismissed` and the message can show again.

```tsx
<FormField label="Password" name="password" autoComplete="current-password" type="password" errors={errors?.password} />
```
- `current-password` tells password managers to **fill in** the saved password (register uses `new-password` to suggest one).

---

### 3.8 `src/app/(auth)/login/page.tsx`
```tsx
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ registered?: string }> }) {
  if (await getCurrentUser()) redirect(Routes.dashboard);
  const { registered } = await searchParams;
```
- Already logged in (according to the **real** DB session) → go to the dashboard.
- `searchParams` is a **Promise** in Next.js 15+, so it's awaited.
- `?registered=1` from the register redirect → green banner.

---

### 3.9 `src/lib/auth/current-user.ts`
```ts
export async function getCurrentUser() {
  const session = await getSession();
  return session?.user ?? null;
}
```
- "Who is logged in, if anyone?" Use it where logged-out visitors are allowed (login page, landing page).

```ts
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect(Routes.login);
  return user;
}
```
- "Must be logged in." The first line of every protected page or action.
- `redirect()` has the return type `never`, so after the `if` TypeScript knows `user` is **not null**. Callers get a clean, non-null user.

**The bug you found:** without `await`, `user` was a Promise. A Promise is always truthy, so the guard never redirected. Then the dashboard did `where: { userId: undefined }`, and **Prisma treats `undefined` as "no filter"**, returning counts across all users. Lesson: if TypeScript says the user might be null in a protected page, the guard is broken. Don't silence it with `?.`.

---

### 3.10 `src/proxy.ts`

```ts
const PROTECTED_PAGES = [Routes.dashboard, Routes.settings, Routes.accounts, Routes.budgets, Routes.transactions];
```
- Path prefixes that require a login.

```ts
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
```
- `proxy` (Next 16's name for middleware) runs **before** every matched request.
- `cookies.has`: does the cookie exist? There's **no DB call**, so it's fast but can't tell if the cookie is valid.

```ts
  const isProtected = PROTECTED_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
```
- `.some()`: true if any prefix matches. `/accounts` and `/accounts/123` match; `/accountsXYZ` doesn't.

```ts
  if (isProtected && !hasSession) {
    const url = new URL(Routes.login, request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
```
- No cookie on a protected path → `/login?next=/dashboard` (`next` is for "return after login" later).
- `NextResponse.next()`: continue normally.

```ts
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
```
- A regex with a **negative lookahead** `(?!...)`: run on every path *except* static files and images.

**Two layers:**
| Layer | Checks | Strength |
|---|---|---|
| `proxy.ts` | Cookie exists | Optimistic: fast first filter |
| `requireUser()` | Cookie → hash → DB row → not expired | Authoritative: the real decision |

**Why the proxy doesn't send logged-in users away from `/login`:** an **expired** cookie still "exists". The proxy would send it to `/dashboard`, `requireUser` would send it back to `/login`, and you'd loop forever. The login page does that check with the real session instead.

---

### 3.11 `src/app/(auth)/logout/action.ts`
```ts
"use server";
export async function logout() {
  await deleteSession();
  logger.info("logout ok");
  redirect(Routes.login);
}
```
- No form fields → no schema → no `createAction` needed.
- Used as `<form action={logout}>`, so it's a **POST**. A GET link (`<a href="/logout">`) could be triggered by another website loading an image URL; Server Actions are POST and Next.js checks their origin.

---

### 3.12 `src/app/dashboard/page.tsx`
```tsx
const user = await requireUser();
```
- The authoritative check; `user` is non-null afterwards.

```tsx
const [accounts, categories, transactions] = await Promise.all([
  prisma.account.count({ where: { userId: user.id } }),
  prisma.category.count({ where: { userId: user.id } }),
  prisma.transaction.count({ where: { userId: user.id } }),
]);
```
- `Promise.all`: the three queries run **at the same time**, about 3× faster than awaiting them one by one.
- `where: { userId: user.id }`: **data isolation**. There's no RLS here (unlike Supabase), so every query must be scoped by the code.

```tsx
<form action={logout}><Button type="submit" variant="outline">Log out</Button></form>
```
- A Server Action used directly in a Server Component's form. No client component needed.

```tsx
{[{ label: "Accounts", value: accounts }, ...].map((stats) => (
  <Card key={stats.label}> ... </Card>
))}
```
- Build an array of data, then `.map` it to UI. `key` lets React track each item.

---

## 4. Concepts introduced on Day 4

| Concept | Where | One line |
|---|---|---|
| Stateless HTTP | — | Each request is independent; cookies carry identity |
| Session token | `randomBytes(32)` | Unguessable random secret |
| Token hashing | `sha256` | DB leak ≠ usable tokens |
| HttpOnly / Secure / SameSite | cookie options | Block JS theft / force HTTPS / block CSRF |
| `cookies()` / `headers()` | `next/headers` | Async server APIs for the request |
| `cache()` | `getSession` | One DB lookup per request |
| Account enumeration | login message | Don't reveal which emails exist |
| Timing attack | `DUMMY_HASH` | Equal work → equal response time |
| Rate limiting | `rate-limit.ts` | Cap attempts per key per window |
| `upsert` / `increment` | rate-limit | Create-or-update / atomic +1 |
| Optimistic vs authoritative | proxy vs `requireUser` | Fast filter vs real check |
| `never` type | `redirect()` | TypeScript knows code after it doesn't run |
| Event bubbling | form `onChange` | Child events reach the parent |
| `Promise.all` | dashboard | Parallel async work |
| Prisma `undefined` filter | the bug | `where: { x: undefined }` = no filter |

---

## 5. Small fixes still open in your files

| File | Fix |
|---|---|
| `lib/auth/current-user.ts` | Add `import "server-only";` as line 1 |
| `lib/auth/password.ts` | Add `import "server-only";` as line 1; `Promise<Boolean>` → `Promise<boolean>` |
| `app/dashboard/page.tsx` | `user?.name` / `user?.email` → `user.name` / `user.email` (the guard guarantees a user) |
| `prisma/schema.prisma` | Indent the `RateLimit` fields (run `npx prisma format`) |

---

## 6. Interview answers

**"How does authentication work in your app?"**
> "I built it from scratch. Passwords are hashed with bcrypt. On login I validate with Zod, rate-limit per email and IP, and compare against the stored hash, or a dummy hash if the user doesn't exist, so timing and messages don't reveal which accounts exist. A successful login creates a database session: a 32-byte random token goes in an HttpOnly, SameSite=Lax cookie, and only its SHA-256 hash is stored. Each request hashes the cookie and looks up the session, checking expiry."

**"How do you protect routes?"**
> "Two layers. A proxy redirects requests without a session cookie, which is fast but optimistic. Every protected page and action calls `requireUser()`, which validates the session against the database. Then every query is scoped by userId, since without row-level security the application enforces isolation."

**"Why database sessions instead of JWT?"**
> "Instant revocation: logout deletes the row and the token is dead. With JWTs you'd need a blocklist or short expiries. The cost is one indexed lookup per request, which is fine for a web app."

**"Tell me about a bug you found."**
> "A missing `await` in my auth guard meant it checked a Promise, which is always truthy, so it never redirected. The dashboard then queried with `userId: undefined`, and Prisma treats undefined as no filter, so a forged cookie showed counts across all users. I fixed the await, removed the optional chaining that had hidden the type error, and now rely on `requireUser()` returning a non-null user."
