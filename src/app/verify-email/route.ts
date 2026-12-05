import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { consumeOneTimeToken } from "@/lib/auth/tokens";
import { logger } from "@/lib/logger";
import { Routes } from "@/lib/routes";
import { TokenType } from "@/generated/prisma/enums";

// GET /verify-email?token=...  (the link from the email)
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const userId = token
    ? await consumeOneTimeToken(token, TokenType.VERIFY_EMAIL)
    : null;

  if (!userId) {
    logger.warn("verify email failed", { reason: "invalid or expired token" });
    return NextResponse.redirect(
      new URL(`${Routes.login}?verify=invalid`, request.url),
    );
  }

  await prisma.user.update({
    where: { id: userId },
    data: { emailVerified: new Date() },
  });

  logger.info("email verified", { userId });
  return NextResponse.redirect(
    new URL(`${Routes.login}?verified=1`, request.url),
  );
}
