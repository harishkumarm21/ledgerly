import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getTransaction, getTransactionOptions } from "@/lib/data/transactions";
import { todayString, toDayString } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TransactionForm } from "../../transaction-form";

export const metadata = { title: "Edit transaction · Ledgerly" };

export default async function EditTransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [t, { accounts, categories }] = await Promise.all([
    getTransaction(user.id, id),
    getTransactionOptions(user.id),
  ]);
  if (!t) notFound();

  // Active accounts + any archived account this transaction already uses
  const usable = accounts.filter((a) => !a.isArchived || a.id === t.accountId || a.id === t.toAccountId);

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle className="text-xl">Edit transaction</CardTitle>
      </CardHeader>
      <CardContent>
        <TransactionForm
          accounts={usable}
          categories={categories}
          defaultDate={todayString()}
          transaction={{
            id: t.id,
            type: t.type,
            amount: t.amount.toString(),
            date: toDayString(t.date),
            accountId: t.accountId,
            toAccountId: t.toAccountId ?? "",
            categoryId: t.categoryId ?? "",
            note: t.note ?? "",
          }}
        />
      </CardContent>
    </Card>
  );
}
