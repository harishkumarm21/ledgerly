# Walkthrough: Register flow, line by line

Your own files, explained in the order the code actually runs when a user clicks **Create account**.

---

## 0. The map

```
BROWSER                                   SERVER
───────                                   ──────
register/page.tsx        (layout)
  └─ register-form.tsx   ("use client")
       └─ form-field.tsx (input + error)
            │  click submit → FormData
            ▼  (network request, Next.js does it for you)
                                          register/action.ts   ("use server")
                                            └─ lib/action.ts   createAction wrapper
                                                 ├─ lib/validations/auth.ts  (Zod)
                                                 ├─ handler (your logic)
                                                 │    ├─ lib/auth/password.ts (bcrypt)
                                                 │    └─ lib/prisma.ts        (DB)
                                                 ├─ lib/errors.ts  (error → message)
                                                 └─ lib/logger.ts  (terminal logs)
            ◄──────────── FormState { ok, error, fieldErrors, values } or redirect
```

**Two kinds of files:**

| Kind | Files | Your goal |
|---|---|---|
| Core flow | page, register-form, form-field, register/action, validations/auth, password | Understand every line, write alone |
| Infrastructure | lib/action, lib/errors, lib/logger, lib/prisma | Understand what each part does, explain in interviews |

---

## 1. One click, step by step

User types `name: Harish`, `email: harish@mail.com`, passwords `password123`, and clicks **Create account**.

```
 1. Browser collects inputs by their `name` attribute → FormData
      { name: "Harish", email: "harish@mail.com", password: "...", confirmPassword: "..." }
 2. useActionState sets pending = true → button shows "Creating Account"
 3. Next.js sends FormData to the server, calls register(prevState, formData)
 4. createAction: start timer, FormData → plain object
 5. registerSchema.safeParse(object)
      fail → return { ok:false, fieldErrors, values } → step 11
 6. handler({ name, email, password })  ← clean, typed data
 7. hashPassword("password123") → "$2b$10$...."
 8. prisma.user.create(...) → INSERT user + 10 categories (one transaction)
      duplicate email → P2002 → throw AppError("EMAIL_TAKEN") → step 10
 9. redirect("/login?registered=1") → throws a special "navigate" signal
      createAction catches it → logs INFO "action ok" → rethrows → browser goes to /login
10. Error path: toActionError turns the error into { ok:false, error, fieldErrors } + logs WARN/ERROR
11. Browser receives the state → pending = false → errors appear under the inputs
```

---

## 2. File by file

### 2.1 `app/(auth)/register/page.tsx` (Server Component, layout only)

```tsx
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
```
- Imports shadcn's Card pieces. `@/` is the alias for `src/`.
- `{ Card, ... }` is a **named import**: it picks specific exports from the file.

```tsx
import { RegisterForm } from "./register-form";
```
- `./` means "same folder".

```tsx
export default function RegisterPage() {
```
- `export default` means this is **the page** for the route. Next.js finds it because the file is `app/(auth)/register/page.tsx`, so the URL is `/register`.
- `(auth)` is a **route group**: the brackets keep it out of the URL.
- There's no `"use client"`, so this is a **Server Component**. It renders HTML on the server and ships no JavaScript for itself.

```tsx
<main className="min-h-screen flex items-center justify-center bg-muted/40 px-4">
```
- Tailwind classes: full screen height, flexbox, centered both ways, light grey background (`muted` at 40% opacity), horizontal padding.

```tsx
<Card className="w-full max-w-sm"> ... <RegisterForm /> ... </Card>
```
- The card is full width but never wider than `sm` (24rem). The interactive part is delegated to `RegisterForm`.

**Why split page and form?** The page stays a Server Component (fast, no JS). Only the form, which needs state, becomes a Client Component. Keep the client part as small as possible.

---

### 2.2 `app/(auth)/register/register-form.tsx` (Client Component, the form)

```tsx
"use client";
```
- This file runs **in the browser** (it's also pre-rendered on the server). It's needed because we use a hook (`useActionState`) and react to user events.

```tsx
import { useActionState } from "react";
import { register } from "./action";
```
- `register` lives in a `"use server"` file. The browser does **not** receive its code, only a reference. Calling it sends a request to the server.

```tsx
const [state, formAction, pending] = useActionState(register, null);
```
- `useActionState(action, initialState)` returns three things (**array destructuring**):
  - `state`: whatever the action returned last time (`null` at first)
  - `formAction`: a wrapped version of `register` to put on the form
  - `pending`: `true` while the server is working
- React passes the previous `state` as the first argument to `register` each time. That's why actions have the signature `(prevState, formData)`.

```tsx
const errors = state?.ok === false ? state.fieldErrors : undefined;
```
- `state?.ok`: **optional chaining**. If `state` is `null`, this gives `undefined` instead of crashing.
- `=== false`: checks the failure case explicitly.
- After that check, TypeScript **knows** `state` is the failure shape, so `state.fieldErrors` is allowed. This is called **narrowing**.
- `cond ? a : b`: the **ternary** operator, a one-line if/else.

```tsx
<form action={formAction} className="space-y-4">
```
- Passing a function to `action` makes React submit the form **without a page reload**, building `FormData` from every input that has a `name`.
- `space-y-4`: vertical gap between children.

```tsx
<FormField
  label="Name" name="name" autoComplete="name"
  defaultValue={state?.values?.name}
  errors={errors?.name}
/>
```
- `name="name"` becomes the **FormData key**, which must match the Zod schema key.
- `defaultValue`: the starting text. After a failed submit, the server returns `values`, so the user's typing is put back.
- `errors?.name`: the error array for this field, or `undefined`.
- `autoComplete`: helps the browser's autofill and password managers (`"new-password"` tells them to suggest a strong password).

The password fields have **no `defaultValue`**. Passwords are never sent back to the browser.

```tsx
{state?.ok === false && !state.fieldErrors && (
  <p className="...">{state.error}</p>
)}
```
- `a && b && <p/>`: **conditional rendering**. If any part is falsy, nothing is rendered.
- It shows the general error box only for errors **not** tied to one field (e.g. "Something went wrong").

```tsx
<Button type="submit" className="w-full" disabled={pending}>
  {pending ? "Creating Account" : "Create Account"}
</Button>
```
- `disabled={pending}` prevents double submits and gives the user feedback.

```tsx
<Link href={Routes.login} ...>Log in</Link>
```
- `Link` does client-side navigation (no full reload). `Routes.login` comes from the constants file, so there's no hard-coded string.

---

### 2.3 `components/form-field.tsx` (one input + label + error)

```tsx
"use client";
```
- It has state (`useState`), so it must be a client component.

```tsx
type Props = React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  errors?: string[];
};
```
- `React.ComponentProps<typeof Input>` means "every prop the shadcn `Input` accepts" (type, placeholder, defaultValue, onChange…).
- `&` is an **intersection type**: all of Input's props **plus** our 3 extra ones.
- `errors?:` means the prop is optional.

```tsx
export function FormField({ label, name, errors, onChange, ...inputProps }: Props) {
```
- **Object destructuring** of props: pull out `label`, `name`, `errors`, `onChange` as variables.
- `...inputProps` is **rest**: everything else (type, defaultValue, autoComplete…) collected into one object.

```tsx
const [hidden, setHidden] = useState(false);
const [prevErrors, setPreviousErrors] = useState(errors);
```
- `useState(initial)` returns `[currentValue, setterFunction]`. Calling the setter re-renders the component.
- `hidden`: has the user started fixing this field?
- `prevErrors`: the errors we saw on the last render, used to detect a **new** submit.

```tsx
if (errors !== prevErrors) {
  setPreviousErrors(errors);
  setHidden(false);
}
```
- Every submit returns a **new array object**, so `!==` is true after each submit, which resets `hidden` and shows the errors again.
- This "adjust state when a prop changes" pattern runs during render. It's the React-recommended alternative to `useEffect` for this case.

```tsx
const error = hidden ? undefined : errors?.[0];
```
- Show only the **first** error message for the field, unless the user is typing.
- `errors?.[0]`: optional chaining on an array index.

```tsx
const errorId = `${name}-error`;
```
- A **template literal** builds a unique id like `email-error`.

```tsx
<Label htmlFor={name}>{label}</Label>
<Input
  id={name}
  name={name}
  aria-invalid={!!errors?.length}
  aria-describedby={errors?.length ? errorId : undefined}
  onChange={(e) => { setHidden(true); onChange?.(e); }}
  {...inputProps}
/>
```
- `htmlFor` + `id` link the label and input: clicking the label focuses the input, and screen readers read the label.
- `aria-invalid`: tells screen readers (and shadcn's styles) that the field has an error. `!!x` converts any value to `true`/`false`.
- `aria-describedby`: the screen reader reads the error text with the field.
- `onChange`: when the user types, hide the error, then call the parent's `onChange` if one was passed (`?.()` means "call only if it exists").
- `{...inputProps}`: **spread**, which passes all remaining props onto the Input.

```tsx
{error && <p id={errorId} className="text-sm text-destructive">{error}</p>}
```
- Renders the red message only when there is one. `text-destructive` is shadcn's red color.

---

### 2.4 `app/(auth)/register/action.ts` (the Server Action)

```ts
"use server";
```
- Every export of this file becomes a **callable server endpoint**. The browser gets a reference, never the code. **It must be line 1.**

```ts
import { Prisma } from "@/generated/prisma/client";
```
- The `Prisma` namespace contains error classes like `PrismaClientKnownRequestError`.

```ts
export const register = createAction({
  name: "register",
  schema: registerSchema,
  handler: async ({ name, email, password }) => { ... },
});
```
- `createAction(...)` **returns a function**, and that returned function is what the form calls. You pass it:
  - `name`: shows in logs
  - `schema`: how to validate
  - `handler`: your business logic, which receives **already-validated** data
- `async ({ name, email, password }) =>`: an async arrow function that destructures the validated input. `confirmPassword` isn't needed any more, so it isn't pulled out.

```ts
const passwordHash = await hashPassword(password);
```
- `await` pauses until the hash is ready (~100 ms). The plain password is never stored.

```ts
try {
  await prisma.user.create({
    data: {
      name, email, passwordHash,
      categories: { create: DEFAULT_CATEGORIES },
    },
  });
```
- `{ name, email, passwordHash }` is **shorthand** for `{ name: name, email: email, ... }`.
- `categories: { create: [...] }` is a **nested write**: it inserts the user and 10 category rows in **one database transaction**. Either all succeed or none do.

```ts
} catch (err) {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code == "P2002") {
    throw new AppError("EMAIL_TAKEN", "An account with this email already exists", "email");
  }
  throw err;
}
```
- `instanceof` checks "is this error a known Prisma DB error?"
- `P2002` = unique constraint failed, meaning the email already exists (the `@unique` from the schema).
- `throw new AppError(code, message, field)` turns the DB error into an **expected, user-friendly** error attached to the `email` field.
- `throw err`: any **other** error is passed up unchanged, and the wrapper logs it and shows a generic message.

**Why not check `findUnique` first?** Two signups at the same millisecond would both pass the check. The DB unique index is the only race-proof judge.

```ts
redirect(`${Routes.login}?registered=1`);
```
- Sends the browser to `/login?registered=1`. `redirect()` works by **throwing** a special signal, so no code after it runs.
- `?registered=1` is a **query parameter** that the login page reads to show "Account created".

---

### 2.5 `lib/validations/auth.ts` (Zod schemas)

```ts
import { z } from "zod";
```

```ts
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"));
```
- Read it left to right, like a pipeline:
  1. `z.string()`: must be text
  2. `.trim()`: remove spaces at the edges
  3. `.toLowerCase()`: `A@B.com` → `a@b.com`, so the same person can't register twice with different casing
  4. `.pipe(z.email(...))`: **then** check the email format on the cleaned value
- Not exported. It's a reusable building block for the schemas below.

```ts
const password = z.string().min(8, "...").max(72, "Password is too long");
```
- `min(8)`: minimum strength. `max(72)`: bcrypt ignores everything after 72 bytes.

```ts
export const registerSchema = z.object({
  name: z.string().trim().min(2, "...").max(50),
  email,
  password,
  confirmPassword: z.string(),
})
```
- `z.object({...})` describes the expected shape of the whole form.

```ts
.refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});
```
- `.refine` adds a **custom rule** that needs more than one field.
- `path` decides which field the error is shown under.
- It runs **only after** all individual fields pass.

```ts
export const loginSchema = z.object({ email, password: z.string().min(1, "Password is required") });
```
- Login only checks presence. Strength rules belong at signup.

```ts
export type RegisterInput = z.infer<typeof registerSchema>;
```
- Generates the TypeScript type from the schema: `{ name: string; email: string; password: string; confirmPassword: string }`. There's no separate interface to keep in sync.

---

### 2.6 `lib/auth/password.ts` (bcrypt)

```ts
import bcrypt from "bcryptjs";
const SALT_ROUNDS = 10;
```
- A **default import**. The cost factor 10 = 2¹⁰ internal rounds ≈ 100 ms.

```ts
export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}
```
- Generates a random **salt**, hashes, and returns `"$2b$10$<salt><hash>"`. The salt is stored inside the string.
- `: Promise<string>` is the return type: a value that arrives later.

```ts
export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
```
- Used on Day 4 (login). It reads the salt from the stored hash, re-hashes the typed password and compares. You **never** use `hash(plain) === stored`, because a new salt would make it differ every time.

---

### 2.7 `lib/action.ts` (the wrapper, infrastructure)

**What you must be able to say:** "createAction takes a name, a schema and a handler, and returns the real Server Action. That action validates the form with Zod, runs the handler, logs the result with timing, lets redirects through, and converts errors into one result shape."

```ts
import "server-only";
```
- A build error if this file is ever imported into browser code.

```ts
export type FormState<T = void> = (ActionResult<T> & { values?: Record<string, string> }) | null;
```
- What the form receives: the result **plus** the typed values, **or** `null` before the first submit.
- `<T = void>` is a **generic** with a default: `T` is the type of `data` on success.
- `Record<string, string>` = an object with string keys and string values.

```ts
type Options<S extends z.ZodType, T> = {
  name: string;
  schema: S;
  handler: (input: z.output<S>) => Promise<T>;
};
```
- `S extends z.ZodType`: "S can be any Zod schema."
- `z.output<S>`: the type of data the schema **produces** after cleaning. That's how `handler` knows `email` is a string.

```ts
function safeValues(raw: Record<string, FormDataEntryValue>) {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value == "string" && !key.toLowerCase().includes("password")) {
      values[key] = value;
    }
  }
  return values;
}
```
- `Object.entries(obj)` turns `{a: 1}` into `[["a", 1]]`, so you can loop with `for...of`.
- `[key, value]` destructures each pair.
- Keeps only text values, and **skips any key containing "password"**. These values go back to the browser to refill inputs.

```ts
export function createAction<S extends z.ZodType, T>({ name, schema, handler }: Options<S, T>) {
  return async (_prev: FormState<T>, formData: FormData): Promise<FormState<T>> => {
```
- A **higher-order function**: a function that returns another function.
- The returned function **remembers** `name`, `schema` and `handler`. This is called a **closure**.
- `_prev`: the underscore means "required by the signature, but not used".

```ts
const start = Date.now();
const raw = Object.fromEntries(formData);
```
- `Date.now()`: milliseconds, used to measure duration.
- `Object.fromEntries(formData)` turns FormData into a plain object `{ name: "...", email: "..." }`.

```ts
const parsed = schema.safeParse(raw);
if (!parsed.success) {
  logger.debug("validation failed", { action: name });
  return {
    ok: false,
    error: "Please fix the highlighted fields",
    fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    values: safeValues(raw),
  };
}
```
- `safeParse` **never throws**. It returns `{ success: true, data }` or `{ success: false, error }`.
- `z.flattenError(...).fieldErrors` gives `{ email: ["Enter a valid email"], ... }`, exactly what `FormField` needs.
- `as Record<...>` is a **type assertion**: "trust me, TypeScript, it has this shape."
- `logger.debug`: visible in dev only. A validation failure is normal, not a problem.

```ts
try {
  const data = await handler(parsed.data);
  logger.info("action ok", { action: name, durationMs: Date.now() - start });
  return { ok: true, data };
}
```
- Calls **your** business logic with clean data. If it returns normally, log success and return.

```ts
} catch (err) {
  try {
    unstable_rethrow(err);
  } catch (navigation) {
    logger.info("action ok", { action: name, durationMs: Date.now() - start, redirect: true });
    throw navigation;
  }
  return { ...toActionError(err, name), values: safeValues(raw) };
}
```
- `redirect()` throws, so we land in `catch` even on success.
- `unstable_rethrow(err)`: if `err` is a Next.js navigation signal (redirect/notFound), it **throws it again**. Otherwise it does nothing.
- So the inner `catch` only runs for redirects: log success, then hand the signal back to Next.js.
- If `unstable_rethrow` didn't throw, it's a **real error** → `toActionError` converts it, and `...` spreads its fields into the result along with `values`.

---

### 2.8 `lib/errors.ts` (error → message, infrastructure)

**What you must be able to say:** "Expected errors are `AppError`s with safe messages. Known Prisma codes are mapped to friendly text. Anything else is logged with the stack and the user gets a generic message."

```ts
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: FieldErrors };
```
- A **discriminated union**: the `ok` field decides which shape you have. TypeScript forces you to check `ok` before using `data` or `error`.

```ts
export class AppError extends Error {
  constructor(public code: string, message: string, public field?: string) {
    super(message);
    this.name = "AppError";
  }
}
```
- `extends Error`: a custom error type that still behaves like a normal error (has a message and a stack).
- `public code` in the constructor is a shortcut that declares `this.code` and assigns it.
- `super(message)` calls the parent `Error` constructor.

```ts
export function toActionError(err: unknown, action: string): ActionResult<never> {
```
- `unknown`: anything can be thrown in JS, so we must check before using it.

```ts
if (err instanceof AppError) { ... }
```
- Our own expected errors: log `warn`, return its message, attached to `field` if one is given (`{ [err.field]: [...] }` is a **computed key**).

```ts
if (err instanceof Prisma.PrismaClientKnownRequestError) {
  const messages: Record<string, string> = { P2002: "...", P2003: "...", P2025: "..." };
  const message = messages[err.code];
  if (message) { ... return { ok: false, error: message }; }
}
```
- A lookup table: DB code → friendly text, in one place for the whole app.

```ts
logger.error("action crashed", { action, err });
return { ok: false, error: "Something went wrong. Please try again." };
```
- Unknown error = a bug or an outage. The full details go to the logs; the user sees nothing internal.

---

### 2.9 `lib/logger.ts` (logging, infrastructure)

**What you must be able to say:** "Four levels, debug hidden in production. Each line has a timestamp, level, message and context. Keys like password/token/hash are replaced with [REDACTED] automatically. Errors are converted to name, message and stack. Production prints JSON so log tools can search it."

| Part | Job |
|---|---|
| `type Level = "debug" \| "info" \| "warn" \| "error"` | **Union of string literals**: only these 4 are allowed |
| `LEVELS` | Numbers so levels can be compared (`10 < 20`) |
| `MIN_LEVEL` | `info` in production, `debug` in dev |
| `redact(ctx)` | Loop over keys; secret-looking keys → `[REDACTED]`; nested objects → call `redact` again (**recursion**) |
| `serializeError(err)` | `JSON.stringify(new Error())` gives `{}`, so copy name/message/stack out |
| `write(...)` | Skip if below `MIN_LEVEL`; take `err` out with `{ err, ...rest }`; build the line; print with `console.error`/`warn`/`log` |
| `logger = { debug, info, warn, error }` | The only API the app uses, so the internals can change later without touching the app |

---

### 2.10 `lib/prisma.ts` (DB client, infrastructure)

```ts
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```
- `globalThis` survives hot reloads in dev. Module variables don't.
- `a ?? b`: **nullish coalescing**, "use `a` unless it's null/undefined".
- Result: one shared client, instead of a new DB connection pool on every file save.

---

## 3. JavaScript / TypeScript concepts used

| Concept | Example in your code | Meaning |
|---|---|---|
| Object destructuring | `{ name, email } = data` | Pull properties into variables |
| Array destructuring | `[state, formAction, pending] = ...` | Pull items by position |
| Rest | `{ onChange, ...inputProps }` | Collect "everything else" |
| Spread | `{...inputProps}`, `{ ...toActionError(...) }` | Copy all properties in |
| Optional chaining | `state?.values?.email`, `onChange?.(e)` | Stop safely at null/undefined |
| Nullish coalescing | `a ?? b` | Fallback only for null/undefined |
| Ternary | `pending ? "A" : "B"` | One-line if/else |
| Template literal | `` `${name}-error` `` | Strings with variables |
| Arrow function | `(e) => { ... }` | Short function syntax |
| async / await | `await hashPassword(...)` | Wait for a Promise |
| try / catch / throw | action.ts | Handle and raise errors |
| Higher-order function | `createAction` returns a function | Functions that build functions |
| Closure | Returned action remembers `schema` | Inner function keeps outer variables |
| Union type | `"debug" \| "info"` | One of several types |
| Discriminated union | `{ ok: true } \| { ok: false }` | A field tells you the shape |
| Intersection type | `InputProps & { label }` | Both sets of properties |
| Generics | `createAction<S, T>` | Types passed in like parameters |
| `instanceof` | `err instanceof AppError` | Check what class an object is |

---

## 4. Bugs found in your files (fix these)

| File | Line | Problem | Fix |
|---|---|---|---|
| `lib/logger.ts` | 1 | `import { error } from "console";` was auto-imported by VS Code | Delete the line |
| `lib/logger.ts` | 35 | `value instanceof error` (lowercase) checks against `console.error`, not the Error class | `value instanceof Error` |
| `lib/logger.ts` | 7 | `Record<string, number>` allows any key | `Record<Level, number>` |
| `lib/routes.ts` | 8 | `accounts: "accounts"` is missing the `/`, so links would be relative and break | `accounts: "/accounts"` |
| `lib/auth/password.ts` | 9 | `Promise<Boolean>` uses the wrapper object type | `Promise<boolean>` (lowercase) |
| `lib/auth/password.ts` | 1 | No `server-only` guard | Add `import "server-only";` as line 1 |
| `components/form-field.tsx` | 37–38 | `aria-invalid` uses `errors`, so the red border stays while typing | Use `error`: `aria-invalid={!!error}` and `aria-describedby={error ? errorId : undefined}` |
| `register/action.ts` | 34 | Typo "already exits" | "already exists" |
| `validations/auth.ts` | 11, 16 | Typo "atleast" | "at least" |

---

## 5. Interview answer: "Walk me through your registration"

> "The register page is a Server Component that renders a client form. The form uses `useActionState` with a Server Action, so there's no API route; Next.js sends the FormData to the server. Every action goes through my `createAction` wrapper: it validates with a Zod schema that also trims and lowercases the email, then runs the handler. The handler hashes the password with bcrypt and creates the user with their default categories in a single nested write, so it's atomic. Duplicate emails are caught through the database unique constraint (Prisma error P2002), which is race-safe, and turned into a field error. Errors are mapped centrally: expected ones show their message, unknown ones are logged with the stack and the user sees a generic message. Logs are structured, and passwords are redacted automatically. On success it redirects to login."

Practise saying this out loud once. If any sentence feels unclear, re-read that section above.
