"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createAction } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth/current-user";
import { deleteSession, getSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { changePasswordSchema, deleteAccountSchema, profileSchema } from "@/lib/validations/settings";
import { Routes } from "@/lib/routes";

// Re-check the password for sensitive actions (a stolen, unlocked laptop shouldn't be enough)
async function assertPassword(userId: string, plain: string, field: string) {
  const limit = await rateLimit(`reauth:${userId}`, 5, 15 * 60 * 1000);
  if (!limit.ok) throw new AppError("RATE_LIMITED", "Too many attempts. Try again in a few minutes.");

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!(await verifyPassword(plain, user.passwordHash))) {
    throw new AppError("WRONG_PASSWORD", "Password is incorrect", field);
  }
}

export const updateProfile = createAction({
  name: "updateProfile",
  schema: profileSchema,
  handler: async (input) => {
    const user = await requireUser();
    await prisma.user.update({ where: { id: user.id }, data: input });
    revalidatePath("/", "layout"); // name + currency are shown on every page
    return { message: "Profile saved." };
  },
});

export const changePassword = createAction({
  name: "changePassword",
  schema: changePasswordSchema,
  handler: async ({ currentPassword, newPassword }) => {
    const user = await requireUser();
    await assertPassword(user.id, currentPassword, "currentPassword");

    const session = await getSession();
    const passwordHash = await hashPassword(newPassword);

    // New hash + sign out every OTHER device, together
    const [, { count }] = await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.session.deleteMany({ where: { userId: user.id, NOT: { id: session!.id } } }),
    ]);

    logger.info("password changed", { userId: user.id, otherSessionsRevoked: count });
    return { message: count ? `Password changed. Signed out ${count} other device(s).` : "Password changed." };
  },
});

export async function logoutOtherDevices(): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const session = await getSession();
  const { count } = await prisma.session.deleteMany({ where: { userId: user.id, NOT: { id: session!.id } } });
  logger.info("other sessions revoked", { userId: user.id, count });
  revalidatePath(Routes.settings);
  return { ok: true, message: count ? `Signed out ${count} device(s).` : "No other devices were signed in." };
}

export const deleteAccount = createAction({
  name: "deleteAccount",
  schema: deleteAccountSchema,
  handler: async ({ confirmEmail, password }) => {
    const user = await requireUser();
    if (confirmEmail !== user.email) {
      throw new AppError("EMAIL_MISMATCH", "Type your account email exactly", "confirmEmail");
    }
    await assertPassword(user.id, password, "password");

    // Transactions → accounts is RESTRICT, so remove transactions first;
    // deleting the user then cascades to everything else.
    await prisma.$transaction([
      prisma.transaction.deleteMany({ where: { userId: user.id } }),
      prisma.user.delete({ where: { id: user.id } }),
    ]);

    await deleteSession(); // clears the cookie (the row is already gone)
    logger.info("account deleted", { userId: user.id });
    redirect(`${Routes.home}?deleted=1`);
  },
});
