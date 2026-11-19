import { error } from "console";
import "server-only";

type Level = "debug" | "info" | "warn" | "error";
type Context = Record<string, unknown>;

const LEVELS: Record<string, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const MIN_LEVEL: Level =
  process.env.NODE_ENV === "production" ? "info" : "debug";

const SECRET_KEYS = [
  "password",
  "token",
  "hash",
  "secret",
  "cookie",
  "authorization",
];

function redact(ctx: Context): Context {
  const out: Context = {};
  for (const [key, value] of Object.entries(ctx)) {
    const isSecret = SECRET_KEYS.some((e) => key.toLowerCase().includes(e));
    if (isSecret) out[key] = "[REDACTED]";
    else if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !(value instanceof error)
    ) {
      out[key] = redact(value as Context);
    } else out[key] = value;
  }

  return out;
}

function serializeError(err: unknown) {
  if (err instanceof Error)
    return { name: err.name, message: err.message, stack: err.stack };

  return { message: String(err) };
}

function write(level: Level, message: string, ctx: Context = {}) {
  if (LEVELS[level] < LEVELS[MIN_LEVEL]) return;

  const { err, ...rest } = ctx;
  const entry = {
    time: new Date().toISOString(),
    level,
    message,
    ...redact(rest),
    ...(err ? { err: serializeError(err) } : {}),
  };

  const line =
    process.env.NODE_ENV === "production"
      ? JSON.stringify(entry)
      : `${level.toUpperCase().padEnd(5)} ${message} ${JSON.stringify({ ...redact(rest) })}`;

  if (level === "error") console.error(line, err ?? "");
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (msg: string, ctx?: Context) => write("debug", msg, ctx),
  info: (msg: string, ctx?: Context) => write("info", msg, ctx),
  warn: (msg: string, ctx?: Context) => write("warn", msg, ctx),
  error: (msg: string, ctx?: Context) => write("error", msg, ctx),
};
