import Link from "next/link";
import { ArrowRight, Download, Plus, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { getTransactionOptions, listTransactions } from "@/lib/data/transactions";
import { parseFilters } from "@/lib/validations/transaction";
import { formatMoney } from "@/lib/money";
import { formatDay } from "@/lib/dates";
import { CategoryIcon } from "@/lib/category-icons";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Filters } from "./filters";
import { Pagination } from "./pagination";
import { TransactionRowActions } from "./transaction-row-actions";

export const metadata = { title: "Transactions · Ledgerly" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function TransactionsPage({ searchParams }: Props) {
  const user = await requireUser();
  const filters = parseFilters(await searchParams);

  const [{ items, total, pageCount, income, expense }, options] = await Promise.all([
    listTransactions(user.id, filters),
    getTransactionOptions(user.id),
  ]);

  const money = (n: Parameters<typeof formatMoney>[0]) => formatMoney(n, user.currency);
  const { page, ...rest } = filters;
  const linkParams = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v ? String(v) : undefined]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Transactions</h1>
          <p className="text-sm text-muted-foreground">{total} result(s)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            {/* plain <a>: a file download, not a page navigation */}
            <a href={`${Routes.exportTransactions}?${new URLSearchParams(Object.entries(linkParams).filter((e): e is [string, string] => !!e[1])).toString()}`}>
              <Download /> Export CSV
            </a>
          </Button>
          <Button asChild variant="outline">
            <Link href={Routes.importTransactions}><Upload /> Import</Link>
          </Button>
          <Button asChild>
            <Link href={Routes.newTransaction}><Plus /> Add transaction</Link>
          </Button>
        </div>
      </div>

      <Filters filters={filters} accounts={options.accounts} categories={options.categories} />

      <div className="grid grid-cols-3 gap-3 text-sm">
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Income</p><p className="text-lg font-semibold text-green-600">{money(income)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Expense</p><p className="text-lg font-semibold text-destructive">{money(expense)}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-muted-foreground">Net</p><p className="text-lg font-semibold">{money(income.minus(expense))}</p></CardContent></Card>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No transactions match. Try different filters or add one.
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y">
            {items.map((t) => {
              const isTransfer = t.type === "TRANSFER";
              const sign = t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : "";
              const color = t.type === "INCOME" ? "text-green-600" : t.type === "EXPENSE" ? "text-destructive" : "text-muted-foreground";
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-white"
                    style={t.category ? { backgroundColor: t.category.color } : undefined}
                  >
                    {isTransfer ? (
                      <ArrowRight className="size-4 text-muted-foreground" />
                    ) : (
                      <CategoryIcon name={t.category?.icon ?? "tag"} className={`size-4 ${t.category ? "" : "text-muted-foreground"}`} />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {isTransfer ? "Transfer" : (t.category?.name ?? "Uncategorised")}
                      {t.note && <span className="font-normal text-muted-foreground"> · {t.note}</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDay(t.date)} · {t.account.name}
                      {isTransfer && t.toAccount && ` → ${t.toAccount.name}`}
                    </p>
                  </div>

                  <p className={`shrink-0 font-semibold tabular-nums ${color}`}>{sign}{money(t.amount)}</p>
                  <TransactionRowActions id={t.id} />
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Pagination page={page} pageCount={pageCount} params={linkParams} />
    </div>
  );
}
