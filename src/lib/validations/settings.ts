import { z } from "zod";
import { CURRENCY_CODES } from "@/lib/money";
import { email, password } from "@/lib/validations/auth";

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50),
  currency: z.enum(CURRENCY_CODES, { error: "Choose a currency" }),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: password, // same rules as signup
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] })
  .refine((d) => d.newPassword !== d.currentPassword, { message: "Use a different password", path: ["newPassword"] });

export const deleteAccountSchema = z.object({
  confirmEmail: email,
  password: z.string().min(1, "Enter your password"),
});
