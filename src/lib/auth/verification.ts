import "server-only";
import { createOneTimeToken } from "./tokens";
import { sendEmail } from "@/lib/email";
import { verifyEmailTemplate } from "@/lib/email-templates";
import { TokenType } from "@/generated/prisma/enums";
import { env } from "../env";

// Create a fresh link (old ones die) and email it
export async function sendVerificationEmail(user: {
  id: string;
  name: string;
  email: string;
}) {
  const token = await createOneTimeToken(user.id, TokenType.VERIFY_EMAIL);
  const url = `${env.APP_URL}/verify-email?token=${token}`;
  await sendEmail({ to: user.email, ...verifyEmailTemplate(user.name, url) });
}
