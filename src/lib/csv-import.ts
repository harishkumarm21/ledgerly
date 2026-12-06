import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseCsv } from "@/lib/csv";
import { parseDay } from "@/lib/dates";
import { money } from "@/lib/validations/account";

export const MAX_ROWS = 2000;
const REQUIRED = ["date", "type", "amount", "account"] as const;

// 2026-12-06 or 06/12/2026 or 06-12-2026 → "2026-12-06"
function normalizeDate(raw: string) {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/); // day first (India)
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : s;
}

const rowSchema = z.object({
  date: z.preprocess((v) => normalizeDate(String(v ?? "")), z.iso.date("invalid date (use YYYY-MM-DD)")),
  type: z.preprocess((v) => String(v ?? "").trim().toUpperCase(), z.enum(["INCOME", "EXPENSE", "TRANSFER"], { error: "type must be INCOME, EXPENSE or TRANSFER" })),
  amount: z.preprocess((v) => String(v ?? "").replace(/[₹$€£,\s]/g, ""), money.refine((n) => n > 0, "amount must be > 0")),
});

export type ImportResult = { imported: number; errors: string[] };

// Validate EVERY row first; insert only if all are valid (all-or-nothing)
export async function importTransactionsCsv(userId: string, text: string): Promise<ImportResult> {
  const [header, ...rows] = parseCsv(text);
  if (!header) return { imported: 0, errors: ["The file is empty."] };

  const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
  const missing = REQUIRED.filter((c) => col[c] === undefined);
  if (missing.length) return { imported: 0, errors: [`Missing column(s): ${missing.join(", ")}`] };
  if (rows.length === 0) return { imported: 0, errors: ["No rows to import."] };
  if (rows.length > MAX_ROWS) return { imported: 0, errors: [`Too many rows (max ${MAX_ROWS}).`] };

  // Names → ids, case-insensitive, only this user's data
  const [accounts, categories] = await Promise.all([
    prisma.account.findMany({ where: { userId }, select: { id: true, name: true } }),
    prisma.category.findMany({ where: { userId }, select: { id: true, name: true, type: true } }),
  ]);
  const accountId = new Map(accounts.map((a) => [a.name.toLowerCase(), a.id]));
  const categoryId = new Map(categories.map((c) => [`${c.type}:${c.name.toLowerCase()}`, c.id]));

  const get = (r: string[], name: string) => (col[name] === undefined ? "" : (r[col[name]] ?? "").trim());
  const errors: string[] = [];
  const data: {
    userId: string; type: "INCOME" | "EXPENSE" | "TRANSFER"; amount: number; date: Date;
    accountId: string; toAccountId: string | null; categoryId: string | null; note: string | null;
  }[] = [];

  rows.forEach((r, i) => {
    const line = i + 2; // +1 header, +1 human counting
    const parsed = rowSchema.safeParse({ date: get(r, "date"), type: get(r, "type"), amount: get(r, "amount") });
    if (!parsed.success) {
      errors.push(`Row ${line}: ${parsed.error.issues.map((x) => x.message).join("; ")}`);
      return;
    }
    const { date, type, amount } = parsed.data;

    const from = accountId.get(get(r, "account").toLowerCase());
    if (!from) { errors.push(`Row ${line}: unknown account "${get(r, "account")}"`); return; }

    let to: string | null = null;
    let cat: string | null = null;
    if (type === "TRANSFER") {
      to = accountId.get(get(r, "to_account").toLowerCase()) ?? null;
      if (!to) { errors.push(`Row ${line}: unknown to_account "${get(r, "to_account")}"`); return; }
      if (to === from) { errors.push(`Row ${line}: transfer to the same account`); return; }
    } else {
      const name = get(r, "category");
      if (name) {
        cat = categoryId.get(`${type}:${name.toLowerCase()}`) ?? null;
        if (!cat) { errors.push(`Row ${line}: unknown ${type.toLowerCase()} category "${name}"`); return; }
      }
    }

    const note = get(r, "note").replace(/^'(?=[=+\-@])/, "").slice(0, 200) || null; // undo export's formula guard
    data.push({ userId, type, amount, date: parseDay(date), accountId: from, toAccountId: to, categoryId: cat, note });
  });

  if (errors.length) return { imported: 0, errors };

  const { count } = await prisma.transaction.createMany({ data }); // one bulk INSERT
  return { imported: count, errors: [] };
}
