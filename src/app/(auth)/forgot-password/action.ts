"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { createOneTimeToken } from "@/lib/auth/tokens";
import { sendEmail } from "@/lib/email";
import { resetPasswordTemplate } from "@/lib/email-templates";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { TokenType } from "@/generated/prisma/enums";

const HOUR_MS = 60 * 60 * 1000;
const MESSAGE = "If an account exists for that email, we've sent a reset link. It expires in 1 hour.";

export const forgotPassword = createAction({
  name: "forgotPassword",
  schema: forgotPasswordSchema,
  handler: async ({ email }) => {
    // 1. Limit by email AND by IP (stops inbox spam + mass probing)
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
    const byEmail = await rateLimit(`forgot:email:${email}`, 3, HOUR_MS);
    const byIp = await rateLimit(`forgot:ip:${ip}`, 10, HOUR_MS);
    if (!byEmail.ok || !byIp.ok) {
      throw new AppError("RATE_LIMITED", "Too many requests. Please try again later.");
    }

    // 2. Slow, existence-dependent work happens AFTER the response → equal timing
    after(async () => {
      try {
        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true, name: true, email: true },
        });
        if (!user) return; // unknown email → silently nothing

        const token = await createOneTimeToken(user.id, TokenType.RESET_PASSWORD);
        const url = `${env.APP_URL}/reset-password?token=${token}`;
        await sendEmail({ to: user.email, ...resetPasswordTemplate(user.name, url) });
        logger.info("reset email sent", { userId: user.id });
      } catch (err) {
        logger.error("reset email failed", { err }); // the user can't see this; logs can
      }
    });

    // 3. Identical answer for every email
    return { message: MESSAGE };
  },
});