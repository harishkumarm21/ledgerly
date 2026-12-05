# Email
- sendEmail({ to, subject, html, text }) → the only email API in the app
- No RESEND_API_KEY → printed to terminal (dev: unlimited, instant)
- Resend returns { data, error } → must check error, then throw
- html + text → multipart (compatibility + spam score)
- APP_URL → base for links in emails
- onboarding@resend.dev → delivers only to your own account email until a domain is verified
- Route Handler: app/**/route.ts exporting GET/POST → Response.json()

## Verify email
register → user + sendVerificationEmail (separate try: email failure ≠ registration failure)
link → /verify-email (Route Handler GET) → consume(VERIFY_EMAIL) → emailVerified = now → /login?verified=1
dashboard → banner if !emailVerified → resendVerification (requireUser + 3/hour)

- Soft verification (banner) vs strict (block login): trade-off friction vs assurance
- Route Handler for "act + redirect" endpoints (no UI)
- new URL(path, request.url) → absolute redirect
- useTransition → server action from a button
- Every server action re-checks auth (actions are public endpoints)
- Email scanners can pre-click GET links → reset uses a POST form
- Omit<Type, "key"> → type without that key