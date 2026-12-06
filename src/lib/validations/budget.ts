import { z } from "zod";
import { money } from "@/lib/validations/account";
import { currentMonthString } from "@/lib/dates";

export const monthString = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Invalid month");

// ?month= from the URL → valid "YYYY-MM" or the current month
export function parseMonth(value: string | string[] | undefined) {
  const v = Array.isArray(value) ? value[0] : value;
  return monthString.safeParse(v).success ? v! : currentMonthString();
}

const positiveMoney = money.refine((n) => n > 0, "Amount must be greater than 0");

export const createBudgetSchema = z.object({
  categoryId: z.string().min(1, "Choose a category"),
  amount: positiveMoney,
  month: monthString,
});

export const budgetAmountSchema = positiveMoney;
