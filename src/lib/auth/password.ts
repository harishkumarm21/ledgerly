import "server-only";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

// A real bcrypt hash of a throwaway string, computed once at startup.
// Used when the email doesn't exist, so login always costs one bcrypt compare
export const DUMMY_HASH = bcrypt.hashSync("ledgerly-dummy-hash", SALT_ROUNDS);

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
