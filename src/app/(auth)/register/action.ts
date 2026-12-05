"use server";
import { Prisma } from "@/generated/prisma/client";
import { createAction } from "@/lib/action";
import { DEFAULT_CATEGORIES } from "@/lib/auth/default-categories";
import { hashPassword } from "@/lib/auth/password";
import { sendVerificationEmail } from "@/lib/auth/verification";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { Routes } from "@/lib/routes";
import { registerSchema } from "@/lib/validations/auth";
import { redirect } from "next/navigation";

export const register = createAction({
  name: "register",
  schema: registerSchema,
  handler: async ({ name, email, password }) => {
    const passwordHash = await hashPassword(password);

    let user;
    try {
      user = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          categories: { create: DEFAULT_CATEGORIES },
        },
        select: { id: true, name: true, email: true },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code == "P2002"
      ) {
        throw new AppError(
          "EMAIL_TAKEN",
          "An account with this email already exits",
          "email",
        );
      }
      throw err;
    }

    try {
      await sendVerificationEmail(user);
    } catch (error) {
      logger.warn("verfication email failed", { action: "register", error });
    }

    redirect(`${Routes.login}?registered=1`);
  },
});
