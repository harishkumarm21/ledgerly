"use server";

import { createAction } from "@/lib/action";
import { DUMMY_HASH, verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { Routes } from "@/lib/routes";
import { loginSchema } from "@/lib/validations/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const login = createAction({
  name: "login",
  schema: loginSchema,
  handler: async ({ email, password }) => {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });

    const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !valid) {
      throw new AppError("INVALID_CREDENTIALS", "Invalid email or password");
    }

    const userAgent = (await headers()).get("userAgent") ?? undefined;

    await createSession(user.id, userAgent);

    redirect(Routes.dashboard);
  },
});
