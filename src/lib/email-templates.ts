import type { Email } from "@/lib/email";

type Template = Omit<Email, "to">;

function layout(title: string, body: string, cta: { label: string; url: string }) {
  return `
  <div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px">
    <h2 style="margin:0 0 16px">${title}</h2>
    <p style="color:#444;line-height:1.5">${body}</p>
    <a href="${cta.url}" style="display:inline-block;margin:16px 0;padding:10px 18px;background:#111;color:#fff;border-radius:6px;text-decoration:none">${cta.label}</a>
    <p style="color:#888;font-size:12px">If the button doesn't work, open this link:<br>${cta.url}</p>
  </div>`;
}

export function verifyEmailTemplate(name: string, url: string): Template {
  return {
    subject: "Verify your Ledgerly email",
    html: layout(`Welcome, ${name}!`, "Confirm your email address to secure your account. This link expires in 24 hours.", { label: "Verify email", url }),
    text: `Welcome, ${name}!\n\nVerify your email (expires in 24 hours):\n${url}`,
  };
}

export function resetPasswordTemplate(name: string, url: string): Template {
  return {
    subject: "Reset your Ledgerly password",
    html: layout("Reset your password", `Hi ${name}, use the button below to choose a new password. This link expires in 1 hour. If you didn't ask for this, you can ignore this email.`, { label: "Reset password", url }),
    text: `Hi ${name},\n\nReset your password (expires in 1 hour):\n${url}\n\nIf you didn't ask for this, ignore this email.`,
  };
}