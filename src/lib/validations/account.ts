import { z } from "zod";
import { AccountType } from "@/generated/prisma/enums";

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANK: "Bank",
  CASH: "Cash",
  CREDIT_CARD: "Credit card",
  WALLET: "Wallet",
};

// Money from a form arrives as text → coerce to number, max 2 decimals
export const money = z.coerce
  .number({ error: "Enter a valid amount" })
  .min(-10_000_000_000, "Amount is too small")
  .max(10_000_000_000, "Amount is too large")
  .refine((n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6, "Use at most 2 decimal places");

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50, "Name is too long"),
  type: z.enum(AccountType, { error: "Choose an account type" }),
  openingBalance: money,
});

export const updateAccountSchema = accountSchema.extend({
  id: z.string().min(1),
});

export type AccountInput = z.infer<typeof accountSchema>;
