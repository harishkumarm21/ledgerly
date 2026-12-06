import { type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listForExport } from "@/lib/data/transactions";
import { parseFilters } from "@/lib/validations/transaction";
import { csvCell, toCsvLine } from "@/lib/csv";
import { toDayString, todayString } from "@/lib/dates";
import { logger } from "@/lib/logger";

const CSV_HEADER = ["date", "type", "amount", "account", "to_account", "category", "note"];

// GET /transactions/export?type=EXPENSE&from=... → CSV download of the filtered list
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const rows = await listForExport(user.id, filters);

  const lines = [
    toCsvLine(CSV_HEADER),
    ...rows.map((t) =>
      toCsvLine([
        csvCell(toDayString(t.date)),
        csvCell(t.type),
        csvCell(t.amount.toFixed(2)),
        csvCell(t.account.name, { text: true }),
        csvCell(t.toAccount?.name, { text: true }),
        csvCell(t.category?.name, { text: true }),
        csvCell(t.note, { text: true }),
      ]),
    ),
  ];

  logger.info("transactions exported", { userId: user.id, rows: rows.length });

  // "﻿" = BOM so Excel reads ₹ and other UTF-8 characters correctly
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ledgerly-transactions-${todayString()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
