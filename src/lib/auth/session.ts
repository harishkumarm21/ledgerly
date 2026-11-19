import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../prisma";
import { cookies } from "next/headers";
import { cache } from "react";

export const SESSION_COOKIE = "ledgerly_session";
const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function generateToken() {
  return randomBytes(32).toString("base64url");
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string, userAgent?: string) {
  const token = generateToken();
  const expireAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);

  await prisma.session.create({
    data: { tokenHash: hashToken(token), expireAt, userId, userAgent },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expireAt,
  });
}

export const getSession = cache(async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          name: true,
          id: true,
          email: true,
          emailVerified: true,
          currency: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expireAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return session;
});

export async function deleteSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  cookieStore.delete(SESSION_COOKIE);
}
