import "server-only";
import { prisma } from "./prisma";

type Result = { ok: true } | { ok: false; retryAfterMs: number };

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<Result> {
  const now = new Date();
  const row = await prisma.rateLimit.findUnique({ where: { key } });

  if (!row || row.resetAt <= now) {
    const resetAt = new Date(now.getTime() + windowMs);
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, resetAt },
      update: { count: 1, resetAt },
    });
    return { ok: true };
  }

  if (row.count >= limit) {
    return { ok: false, retryAfterMs: row.resetAt.getTime() - now.getTime() };
  }

  await prisma.rateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
  return { ok: true };
}

export async function resetRateLimit(key: string) {
  await prisma.rateLimit.deleteMany({ where: { key } });
}
