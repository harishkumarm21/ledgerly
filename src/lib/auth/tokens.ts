import "server-only";
import type { TokenType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { generateToken, hashToken } from "../crypto";

const HOUR_MS = 60 * 60 * 1000;

// How long each kind of link lives
const TTL: Record<TokenType, number> = {
  VERIFY_EMAIL: 24 * HOUR_MS,
  RESET_PASSWORD: 1 * HOUR_MS,
};

// Create a link token. Returns the RAW token (for the email); the DB keeps only the hash.
export async function createOneTimeToken(userId: string, type: TokenType) {
  const token = generateToken();

  // Both steps in one transaction: old links die, new one is born, or nothing changes
  await prisma.$transaction([
    prisma.oneTimeToken.deleteMany({ where: { userId, type } }),
    prisma.oneTimeToken.create({
      data: {
        userId,
        type,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + TTL[type]),
      },
    }),
  ]);

  return token;
}

// Use a link token. Returns the userId if valid, otherwise null. Works only ONCE.
export async function consumeOneTimeToken(token: string, type: TokenType) {
  const tokenHash = hashToken(token);

  const row = await prisma.oneTimeToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, type: true, expiresAt: true },
  });

  // Unknown, wrong kind, or expired → reject (wrong-kind tokens stay untouched)
  if (!row || row.type !== type) return null;
  if (row.expiresAt < new Date()) {
    await prisma.oneTimeToken.deleteMany({ where: { id: row.id } }); // tidy up
    return null;
  }

  // "Delete to claim": if two requests arrive together, only ONE deletes the row
  const { count } = await prisma.oneTimeToken.deleteMany({ where: { id: row.id } });
  if (count !== 1) return null;

  return row.userId;
}

// Check a token WITHOUT consuming it (for showing the reset page)
export async function isOneTimeTokenValid(token: string, type: TokenType) {
  const row = await prisma.oneTimeToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { type: true, expiresAt: true },
  });
  return !!row && row.type === type && row.expiresAt > new Date();
}