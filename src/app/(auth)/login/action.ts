"use server";

import { createAction } from "@/lib/action";
import { DUMMY_HASH, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { rateLimit, resetRateLimit } from "@/lib/rate-limit";
import { Routes } from "@/lib/routes";
import { loginSchema } from "@/lib/validations/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

const WINDOW_MS = 15 * 60 * 1000;

export const login = createAction({
  name: "login",
  schema: loginSchema,
  handler: async ({ email, password }) => {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

    const byEmail = await rateLimit(`login:email:${email}`, 5, WINDOW_MS);
    const byIp = await rateLimit(`login:ip:${ip}`, 20, WINDOW_MS);
    const blocked = !byEmail.ok ? byEmail : !byIp.ok ? byIp : null;
    if (blocked) {
      const minutes = Math.ceil(blocked.retryAfterMs / 60000);
      throw new AppError(
        "RATE_LIMITED",
        `Too many attempts, Try again in ${minutes} minute(s)`,
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });

    const valid = await verifyPassword(
      password,
      user?.passwordHash ?? DUMMY_HASH,
    );

    if (!user || !valid) {
      throw new AppError("INVALID_CREDENTIALS", "Invalid email or password");
    }

    await resetRateLimit(`login:email:${email}`);

    const userAgent = h.get("user-agent") ?? undefined;

    await createSession(user.id, userAgent);

    redirect(Routes.dashboard);
  },
});
