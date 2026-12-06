# Settings Cheat Sheet

## 1. Files

```
src/lib/validations/settings.ts  profileSchema · changePasswordSchema · deleteAccountSchema
src/lib/user-agent.ts            describeDevice → "Chrome on Windows"
src/lib/money.ts                 CURRENCIES list
src/app/(app)/settings/
├── page.tsx     Profile · Password · Signed-in devices · Delete account
├── forms.tsx    4 client forms + useFormFeedback hook
└── actions.ts   updateProfile · changePassword · logoutOtherDevices · deleteAccount
```

## 2. Flows

```
PROFILE   name + currency → user.update → revalidatePath("/", "layout")  (header + money everywhere)

PASSWORD  current ✓ (rate-limited) → hash new → $transaction[
            user.update(passwordHash),
            session.deleteMany({ userId, NOT: { id: currentSession } })   ← other devices out, you stay in
          ]

DEVICES   sessions where expireAt > now → "This device" = getSession().id
          "Sign out other devices" → same deleteMany

DELETE    typed email === user.email → password ✓ → $transaction[
            transaction.deleteMany({ userId }),   ← first: transactions → accounts is RESTRICT
            user.delete()                          ← cascades sessions, accounts, categories, budgets, tokens
          ] → clear cookie → /?deleted=1
```

## 3. Security rules

| Rule | Where |
|---|---|
| **Re-authenticate** for sensitive actions (current password) | change password, delete account |
| Rate-limit re-auth (5 / 15 min) | `assertPassword` |
| New password ≠ current, same strength rules as signup | Zod `refine` + shared `password` schema |
| Other sessions revoked on password change | `NOT: { id: session.id }` |
| Typed confirmation + browser confirm for delete | `confirmEmail` + `confirm()` |
| Delete is all-or-nothing | `$transaction` |

## 4. New patterns

| Pattern | Code |
|---|---|
| Exclude one row | `where: { userId, NOT: { id } }` |
| Refresh every page | `revalidatePath("/", "layout")` |
| Throw if missing | `findUniqueOrThrow` |
| Action returning a success message | `return { message }` → `state.ok && state.data.message` |
| Reusable form state logic | custom hook `useFormFeedback(state)` |
| Cancel a submit | `onSubmit={e => { if (!confirm(...)) e.preventDefault() }}` |
| Reuse schema pieces | `export const email / password` from `validations/auth.ts` |
| Delete order with RESTRICT | delete children with RESTRICT first, then cascade from the parent |

## 5. Interview answers

| Question | Answer |
|---|---|
| Why ask for the current password again? | Re-authentication: a session alone (e.g. an unlocked laptop) shouldn't allow taking over or deleting the account |
| What happens to other devices on password change? | Their sessions are deleted in the same transaction as the new hash; the current one stays |
| How does account deletion work with your FK rules? | Transactions reference accounts with RESTRICT, so they're deleted first in the same transaction; deleting the user cascades the rest |
| How do you show "this device"? | Compare each session's id with the current session from the cookie |
| Why `revalidatePath("/", "layout")`? | Name and currency appear in the shared layout and every money value, so the whole app's cache is refreshed |
