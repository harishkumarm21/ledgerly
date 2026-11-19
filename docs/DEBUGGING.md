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