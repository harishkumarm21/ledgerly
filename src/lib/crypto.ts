import "server-only";
import { createHash, randomBytes } from "node:crypto";

// 32 secure random bytes → URL/cookie-safe text
export function generateToken() {
  return randomBytes(32).toString("base64url");
}

// Fast one-way hash: fine for random tokens (bcrypt is for human passwords)
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}