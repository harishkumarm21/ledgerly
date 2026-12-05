"use server";

import { requireUser } from "@/lib/auth/current-user";
import { sendVerificationEmail } from "@/lib/auth/verification";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

// No form fields → plain Server Action returning a small result
export async function resendVerification(): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();                         // never trust the client: re-check
  if (user.emailVerified) return { ok: true, message: "Your email is already verified." };

  const limit = await rateLimit(`verify:${user.id}`, 3, 60 * 60 * 1000); // 3 per hour
  if (!limit.ok) return { ok: false, message: "Too many emails sent. Try again later." };

  try {
    await sendVerificationEmail(user);
    logger.info("verification resent", { userId: user.id });
    return { ok: true, message: "Verification email sent. Check your inbox." };
  } catch (err) {
    logger.error("verification resend failed", { userId: user.id, err });
    return { ok: false, message: "Could not send the email. Please try again." };
  }
}