"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/current-user";
import { importTransactionsCsv, type ImportResult } from "@/lib/csv-import";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { Routes } from "@/lib/routes";

const MAX_BYTES = 1_000_000; // 1 MB (also the default Server Action body limit)

export async function importTransactions(_prev: ImportResult | null, formData: FormData): Promise<ImportResult> {
  const user = await requireUser();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { imported: 0, errors: ["Choose a CSV file."] };
  if (!file.name.toLowerCase().endsWith(".csv")) return { imported: 0, errors: ["The file must be a .csv"] };
  if (file.size > MAX_BYTES) return { imported: 0, errors: ["The file is larger than 1 MB."] };

  const limit = await rateLimit(`import:${user.id}`, 10, 60 * 60 * 1000);
  if (!limit.ok) return { imported: 0, errors: ["Too many imports. Try again later."] };

  try {
    const result = await importTransactionsCsv(user.id, await file.text());
    logger.info("csv import", { userId: user.id, imported: result.imported, errors: result.errors.length });
    if (result.imported) {
      revalidatePath(Routes.transactions);
      revalidatePath(Routes.accounts);
      revalidatePath(Routes.dashboard);
    }
    return result;
  } catch (err) {
    logger.error("csv import failed", { userId: user.id, err });
    return { imported: 0, errors: ["Something went wrong. Please try again."] };
  }
}
