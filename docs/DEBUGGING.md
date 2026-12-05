## --webpack
- Turbopack panic repeats → delete .next + disable experimental flags
- Last resort → "next dev --webpack" (same code, different bundler)
- Turbopack = new Rust bundler (fast) | Webpack = older JS bundler (stable)

## "use server" placement
- Put it ONLY in files whose exports the browser calls (actions.ts per feature)
- Never in helpers (lib/action.ts, lib/errors.ts, lib/prisma.ts) → those use "server-only"
- "use server" → exports become callable endpoints
- "server-only" → file can never reach the browser (build error if imported there)
- Symptom of missing "use server": Can't resolve 'fs' / 'net' / node:… in a client import trace
- Symptom of wrong "use server": "Server Actions must be async functions"


- Missing await → Promise is truthy → if (!x) checks silently pass
- Prisma: where { userId: undefined } = NO filter → returns everyone's data
- user?.id in a protected page = broken guard; never silence it with ?.
- ESLint rule to catch it: @typescript-eslint/no-misused-promises

- P1012 "Expected a string value, but received literal value" → missing quotes, e.g. @@map("name")
- npm = package manager + scripts | npx = run a CLI from node_modules (npx prisma ...)
- npx prisma validate → check the schema before migrating

- "undefined" inside a URL/string → missing env var
- .env changes → restart the dev server
- lib/env.ts validates env with Zod at startup → fail fast with the variable name
- Fail fast > fail silently (an email with "undefined/..." reaches users)