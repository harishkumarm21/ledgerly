# Errors & Logging
## Logger (lib/logger.ts)
- Levels: debug < info < warn < error; prod min = info
- warn = expected failure (wrong password) | error = bug/outage
- Structured: key=value / JSON → searchable
- Redact by key name (password, token, hash...) → safe by default
- Errors → serialize {name, message, stack}
- One wrapper → swap to pino/Sentry later in one file

## Errors (lib/errors.ts)
- ActionResult<T> = { ok: true, data } | { ok: false, error, fieldErrors? }
- AppError(code, message, field?) → expected, message safe for user
- toActionError: AppError → its msg | P2002/P2003/P2025 → friendly | else → log + generic
- warn = expected | error = crash
- Discriminated union → must check `ok` before `data`