import "server-only";
import { Resend } from "resend";
import { logger } from "@/lib/logger";

// Only create the client when a key exists → dev works without an account
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const FROM = process.env.EMAIL_FROM ?? "Ledgerly <onboarding@resend.dev>";

export type Email = {
  to: string;
  subject: string;
  html: string;   // the pretty version
  text: string;   // plain version: some clients show only this; also helps spam scores
};

export async function sendEmail(email: Email) {
  // DEV FALLBACK: print instead of sending
  if (!resend) {
    logger.info("📧 email NOT sent (no RESEND_API_KEY), content below", {
      to: email.to,
      subject: email.subject,
    });
    console.log(`\n----- EMAIL to ${email.to} -----\n${email.text}\n-----------------------------\n`);
    return;
  }

  // REAL SEND: Resend returns { data, error } instead of throwing
  const { error } = await resend.emails.send({ from: FROM, ...email });

  if (error) {
    logger.error("email failed", { to: email.to, reason: error.message });
    throw new Error(`Email failed: ${error.message}`); // → createAction → generic message
  }

  logger.info("email sent", { to: email.to, subject: email.subject });
}