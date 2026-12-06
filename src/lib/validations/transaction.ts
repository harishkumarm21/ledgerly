import { z } from "zod";
import { TransactionType } from "@/generated/prisma/enums";
import { money } from "@/lib/validations/account";

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  EXPENSE: "Expense",
  INCOME: "Income",
  TRANSFER: "Transfer",
};

// Empty <select> / <input> → undefined
const optionalId = z.preprocess((v) => (v === "" ? undefined : v), z.string().optional());

export const transactionFields = z.object({
  type: z.enum(TransactionType, { error: "Choose a type" }),
  amount: money.refine((n) => n > 0, "Amount must be greater than 0"),
  date: z.iso.date("Pick a valid date"),
  accountId: z.string().min(1, "Choose an account"),
  toAccountId: optionalId,
  categoryId: optionalId,
  note: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(200, "Note is too long").optional()),
});

// Rules that depend on the type → superRefine (runs after the fields pass)
export function typeRules(
  data: { type: string; accountId: string; toAccountId?: string; categoryId?: string },
  ctx: z.RefinementCtx,
) {
  if (data.type === "TRANSFER") {
    if (!data.toAccountId) {
      ctx.addIssue({ code: "custom", path: ["toAccountId"], message: "Choose the account to transfer to" });
    } else if (data.toAccountId === data.accountId) {
      ctx.addIssue({ code: "custom", path: ["toAccountId"], message: "Pick a different account" });
    }
  } else if (!data.categoryId) {
    ctx.addIssue({ code: "custom", path: ["categoryId"], message: "Choose a category" });
  }
}

export const transactionSchema = transactionFields.superRefine(typeRules);
export const updateTransactionSchema = transactionFields.extend({ id: z.string().min(1) }).superRefine(typeRules);

export type TransactionInput = z.infer<typeof transactionSchema>;

// ---------- list filters from the URL (?q=&type=&page=) ----------

export const PAGE_SIZE = 20;

const filterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  type: z.enum(TransactionType).optional().catch(undefined),
  accountId: z.string().optional().catch(undefined),
  categoryId: z.string().optional().catch(undefined), // "none" = uncategorised
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});

export type TransactionFilters = z.infer<typeof filterSchema>;

// URL values are string | string[] | undefined and untrusted → clean, never throw
export function parseFilters(params: Record<string, string | string[] | undefined>): TransactionFilters {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v !== undefined && v !== "") clean[key] = v;
  }
  return filterSchema.parse(clean);
}
