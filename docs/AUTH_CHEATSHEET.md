# Auth Cheat Sheet: Ledgerly

Diagrams, tables, code. No essays.

---

## 1. All flows on one page

```
REGISTER   form ─► Zod ─► bcrypt.hash ─► user.create (+categories) ─► token VERIFY_EMAIL ─► email ─► /login?registered=1
VERIFY     link /verify-email?token ─► consume(VERIFY_EMAIL) ─► user.emailVerified = now ─► /login?verified=1
LOGIN      form ─► Zod ─► rate limit ─► findUnique ─► bcrypt.compare (dummy if no user) ─► createSession ─► /dashboard
REQUEST    proxy: cookie? ─► page: requireUser() ─► sha256(cookie) ─► session row ─► not expired ─► user
LOGOUT     POST ─► delete session row + cookie ─► /login
FORGOT     form ─► Zod ─► rate limit ─► SAME message ─► after(): user? ─► token RESET_PASSWORD ─► email
RESET      GET page: check token ─► POST: consume ─► bcrypt.hash ─► tx[update hash, delete ALL sessions] ─► /login?reset=1
```

---

## 2. Data

```
users 1 ──< sessions          tokenHash @unique · expireAt · userAgent
      1 ──< one_time_tokens   tokenHash @unique · type VERIFY_EMAIL|RESET_PASSWORD · expiresAt
rate_limits                   key @id · count · resetAt
```

| Table | Stores | Never stores |
|---|---|---|
| users | `passwordHash` (bcrypt) | password |
| sessions | `sha256(token)` | raw token |
| one_time_tokens | `sha256(token)` | raw token |

---

## 3. File map

| File | Job | Level |
|---|---|---|
| `lib/validations/auth.ts` | Zod schemas | 🧠 write |
| `lib/auth/password.ts` | `hashPassword` · `verifyPassword` · `DUMMY_HASH` | 🧠 write |
| `lib/auth/crypto.ts` | `generateToken` · `hashToken` | 🧠 write |
| `lib/auth/session.ts` | `createSession` · `getSession` · `deleteSession` | 🧠 write |
| `lib/auth/current-user.ts` | `getCurrentUser` · `requireUser` | 🧠 write |
| `lib/auth/tokens.ts` | `createOneTimeToken` · `consumeOneTimeToken` · `isOneTimeTokenValid` | 🔑 explain |
| `lib/rate-limit.ts` | fixed-window limiter | 🔑 explain |
| `lib/email.ts` | `sendEmail` (Resend / terminal) | 🔑 explain |
| `lib/action.ts` · `errors.ts` · `logger.ts` | wrapper · AppError · logs | 🔑 explain |
| `proxy.ts` | cookie exists? → else /login | 🧠 write |
| `app/(auth)/*/action.ts` | register · login · logout · forgot · reset | 🧠 write |
| `app/verify-email/route.ts` | GET link handler | 🔑 explain |

---

## 4. Attack → defence → where

| Attack | Defence | Where |
|---|---|---|
| DB leak → passwords | bcrypt, salt, cost 10 | `password.ts` |
| DB leak → sessions / links | store `sha256(token)` only | `session.ts` · `tokens.ts` |
| Guessing tokens | 32 random bytes (`crypto.randomBytes`) | `crypto.ts` |
| XSS steals cookie | `httpOnly` | `createSession` |
| CSRF | `sameSite: "lax"` + POST-only actions | cookie · Server Actions |
| Sniffing | `secure` (HTTPS) · `sslmode=verify-full` | cookie · `.env` |
| Brute force | 5/email + 20/IP per 15 min | `login/action.ts` |
| Account enumeration (message) | same error / same message | login · forgot |
| Account enumeration (timing) | `DUMMY_HASH` · `after()` | login · forgot |
| Reused reset link | single use (delete-to-claim) + 1h expiry | `consumeOneTimeToken` |
| Stolen session after reset | delete ALL sessions | `reset/action.ts` |
| Token in Referer | `referrer: "no-referrer"` | reset page |
| Duplicate signup race | DB `@unique` + catch P2002 | `register/action.ts` |
| Forged / expired cookie | DB lookup + expiry check | `getSession` |
| Reading others' data | `requireUser()` + `where: { userId }` | every page / action |
| Server code in browser | `"server-only"` · `"use server"` only in action files | lib / actions |

---

## 5. Minimal auth from scratch (machine-coding version)

No wrapper, no logger, no email. **This is what you write in an interview.** ~100 lines.

### 5.1 Schema
```prisma
model User {
  id           String    @id @default(cuid())
  email        String    @unique
  passwordHash String
  sessions     Session[]
}

model Session {
  id        String   @id @default(cuid())
  tokenHash String   @unique
  expiresAt DateTime
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

### 5.2 `lib/auth.ts`: everything server-side
```ts
import "server-only";
import bcrypt from "bcryptjs";
import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

const COOKIE = "session";
const TTL = 30 * 24 * 60 * 60 * 1000;

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL);
  await prisma.session.create({ data: { tokenHash: hash(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", expires: expiresAt,
  });
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await prisma.session.findUnique({
    where: { tokenHash: hash(token) },
    include: { user: { select: { id: true, email: true } } },
  });
  if (!s || s.expiresAt < new Date()) return null;
  return s.user;
});

export async function requireUser() {
  const user = await getUser();          // ⚠️ await!
  if (!user) redirect("/login");
  return user;
}

export async function deleteSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hash(token) } });
  store.delete(COOKIE);
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const verifyPassword = (p: string, h: string) => bcrypt.compare(p, h);
```

### 5.3 `app/auth/actions.ts`: register / login / logout
```ts
"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession, deleteSession, hashPassword, verifyPassword } from "@/lib/auth";

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8),
});
type State = { error?: string } | null;

export async function register(_: State, fd: FormData): Promise<State> {
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Invalid email or password (min 8)" };
  try {
    const user = await prisma.user.create({
      data: { email: p.data.email, passwordHash: await hashPassword(p.data.password) },
    });
    await createSession(user.id);
  } catch (e: any) {
    if (e?.code === "P2002") return { error: "Email already registered" };
    throw e;
  }
  redirect("/dashboard");                // outside try/catch
}

export async function login(_: State, fd: FormData): Promise<State> {
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Invalid email or password" };
  const user = await prisma.user.findUnique({ where: { email: p.data.email } });
  const ok = user && (await verifyPassword(p.data.password, user.passwordHash));
  if (!user || !ok) return { error: "Invalid email or password" };   // same message
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
```

### 5.4 `app/login/page.tsx`: the form
```tsx
"use client";
import { useActionState } from "react";
import { login } from "@/app/auth/actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action}>
      <input name="email" type="email" required />
      <input name="password" type="password" required />
      {state?.error && <p>{state.error}</p>}
      <button disabled={pending}>{pending ? "..." : "Log in"}</button>
    </form>
  );
}
```

### 5.5 `app/dashboard/page.tsx`: protected
```tsx
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/auth/actions";

export default async function Dashboard() {
  const user = await requireUser();
  return (
    <main>
      <p>Hi {user.email}</p>
      <form action={logout}><button>Log out</button></form>
    </main>
  );
}
```

### 5.6 `proxy.ts`: optimistic guard
```ts
import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/dashboard") && !req.cookies.has("session")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}
```

### Build order in an interview (≈ 45 min)
```
1. Schema (User, Session) + migrate          5 min
2. lib/auth.ts: hash, createSession, getUser 15 min
3. register + login actions                  10 min
4. login form (useActionState)                5 min
5. dashboard + requireUser + logout           5 min
6. proxy                                      5 min
```

---

## 6. Full Ledgerly vs minimal

| Feature | Minimal | Ledgerly adds |
|---|---|---|
| Validation | one schema | per-form schemas, refine, field errors |
| Errors | `{ error }` | `createAction` + `AppError` + Prisma mapping |
| Logging | — | levels + redaction |
| Login | same message | + dummy hash + rate limit |
| Verify email | — | one-time token 24h |
| Reset | — | one-time token 1h + revoke all sessions |
| Emails | — | Resend + dev fallback |

---

## 7. Next.js rules used

| Rule | Example |
|---|---|
| `"use server"` = callable from browser | line 1 of `*/action.ts` |
| `"server-only"` = never in browser | line 1 of `lib/*` |
| `cookies()` / `headers()` / `searchParams` are async | `await cookies()` |
| `cookies().set` only in actions / route handlers | not in pages |
| `redirect()` throws | keep outside try/catch |
| Server Component default | add `"use client"` only for state/events |
| `useActionState` → `[state, action, pending]` | forms |
| `useTransition` → action from a button | resend verification |
| `route.ts` + `GET` = endpoint without UI | `/verify-email` |
| `after()` = work after the response | forgot password |
| `cache()` = once per request | `getSession` |

---

## 8. One-line interview answers

| Question | Answer |
|---|---|
| How do you store passwords? | bcrypt, per-password salt, cost 10; `compare` to verify |
| Hashing vs encryption? | Hash = one-way; encryption = reversible with a key |
| Why SHA-256 for tokens but bcrypt for passwords? | Tokens are random (unguessable); passwords are weak, so bcrypt must be slow |
| How do users stay logged in? | Random token in HttpOnly cookie; SHA-256 of it in a sessions table |
| Session vs JWT? | Session: instant revoke, 1 DB lookup. JWT: stateless, hard to revoke |
| HttpOnly / SameSite / Secure? | No JS access / no cross-site POST / HTTPS only |
| How are routes protected? | Proxy (cookie exists) + `requireUser()` (DB check) in every page/action |
| How is data isolated? | Every query `where: { userId: user.id }` |
| Brute force? | Rate limit 5/email, 20/IP per 15 min, stored in DB |
| Account enumeration? | Same message + same timing (dummy hash, `after()`) |
| Reset link security? | 32-byte token, hash stored, 1h, single use, revoke all sessions |
| Duplicate signups at the same time? | DB unique index; catch P2002 |
| Why validate on the server? | Client checks can be bypassed |
| Server Action vs API route? | Action: typed function call via POST, no route to write; Route handler: plain HTTP endpoint |

---

## 9. Bugs I hit (and the lesson)

| Bug | Lesson |
|---|---|
| Missing `await` in `requireUser` | A Promise is truthy → the guard never fired |
| `where: { userId: undefined }` | Prisma ignores undefined → returned ALL users' data |
| `"use server"` in `lib/action.ts` | Only action files; helpers use `"server-only"` |
| Missing `"use server"` in an action | Server code bundled for the browser → `fs`/`net` errors |
| `APP_URL` undefined in an email | Validate env with Zod at startup (`lib/env.ts`) |
| `migrate dev` without `generate` | Prisma 7 needs `generate` after every migration |
| Unstyled page with `--webpack` | This template's Tailwind runs through Turbopack |
