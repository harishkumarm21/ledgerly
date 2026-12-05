# Auth
## Validation (Zod)
- Schema = single source: runtime check + TS type (z.infer)
- safeParse → { success, data } | { success: false, error }
- z.flattenError(err).fieldErrors → { field: [msgs] } for the UI
- Clean while validating: trim, toLowerCase
- refine + path → cross-field rule (confirm password)
- Server ALWAYS validates; HTML `required` = UX only
- bcrypt max 72 bytes → cap password length

## Passwords
- Store hash, never plain text
- Hash = one-way | Encryption = reversible with key
- Salt = random per password → same pwd ≠ same hash → no rainbow tables
- Cost 10 = 2^10 rounds, deliberately slow → brute force expensive
- compare(), never re-hash + === (new salt each time)
- "server-only" → build error if imported in client code

## Register
validate (Zod) → hash → user.create + nested categories (1 tx) → redirect /login
- Nested write = atomic (all or nothing)
- Duplicate email → catch P2002 (DB decides), not findUnique-then-create (race)
- Return fieldErrors + values (never passwords) → form refills
- Log real error server-side, show generic message
- redirect() outside try/catch

## Form pattern (MASTER)
page.tsx (server, layout) → form.tsx ("use client")
const [state, formAction, pending] = useActionState(action, null)
- errors = state?.ok === false ? state.fieldErrors : undefined
- <FormField name errors={errors?.x} defaultValue={state?.values?.x} />
- Passwords never refilled
- disabled={pending} → no double submit
- FormField → label + input + error + aria (accessible)

## Sessions (lib/auth/session.ts)
login → random 32-byte token → DB stores sha256(token) → cookie stores token
request → cookie → sha256 → findUnique(tokenHash) → check expiresAt → user
logout → delete row + cookie → token dead instantly

- randomBytes (secure) ≠ Math.random (predictable)
- SHA-256 for random tokens (fast OK) | bcrypt for passwords (slow on purpose)
- Cookie: HttpOnly (no JS/XSS), Secure (HTTPS), SameSite=Lax (CSRF), path=/
- cookies().set → only in Server Actions / Route Handlers
- cache() → one DB lookup per request
- DB session vs JWT → instant revoke vs no lookup

## Login (login/action.ts)
loginSchema → findUnique(email) → verifyPassword(pw, hash ?? DUMMY_HASH)
→ fail: AppError INVALID_CREDENTIALS (no field) → success: createSession → redirect

- Same message for unknown email + wrong password → no account enumeration
- Dummy bcrypt when user missing → equal response time (timing attack)
- select only needed columns
- autoComplete: new-password (register) vs current-password (login)
- searchParams is a Promise (Next 15+)
- HttpOnly cookie → invisible to document.cookie

## Protection
- proxy.ts → optimistic (cookie exists?) → no DB, first filter only
- requireUser() → authoritative (DB session) → in EVERY protected page/action
- Proxy must not bounce logged-in users from /login (expired cookie → loop) → do it in the page
- Every query: where { userId: user.id } (no RLS here → app enforces isolation)
- Logout = POST Server Action (never a GET link) → delete row + cookie
- Promise.all → parallel queries

## Rate limiting (lib/rate-limit.ts)
- Fixed window: key → { count, resetAt }; ≥ limit → block until resetAt
- Keys: login:email:<email> (5/15min), login:ip:<ip> (20/15min)
- Stored in DB (shared across serverless instances); Map would reset per instance
- upsert = create-or-update | { increment: 1 } = atomic +1
- Check before bcrypt; reset email key on success
- IP from x-forwarded-for (first entry) behind a proxy

## Forgot password (forgot-password/action.ts)
Zod → rate limit (3/h email, 10/h IP) → after(find user → token → email) → same message always

- Message enumeration → identical response for known/unknown emails
- Timing enumeration → slow work in after() → equal response time
- after() (next/server) → runs after the response; serverless keeps it alive
- Errors inside after() → must be logged there (can't reach the user)
- Action returning data → state.ok && state.data.message → early-return success UI

## Reset password
GET page → isOneTimeTokenValid (check only) → form with hidden token
POST action → consume (single use) → hash → $transaction[update hash, delete ALL sessions] → /login?reset=1

- Check on GET, consume on POST → email scanners can't burn the link
- Revoke all sessions on reset → kicks out attackers (DB sessions advantage)
- Hash before the transaction → keep transactions short
- $transaction([...]) returns results in order → destructure
- metadata referrer: no-referrer → token not leaked via Referer
- Reset proves inbox ownership → set emailVerified