import { requireUser } from "@/lib/auth/current-user";
import { getTransactionOptions } from "@/lib/data/transactions";
import { todayString } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TransactionForm } from "../transaction-form";

export const metadata = { title: "Add transaction · Ledgerly" };

export default async function NewTransactionPage() {
  const user = await requireUser();
  const { accounts, categories } = await getTransactionOptions(user.id);

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle className="text-xl">Add transaction</CardTitle>
      </CardHeader>
      <CardContent>
        {accounts.filter((a) => !a.isArchived).length === 0 ? (
          <p className="text-sm text-muted-foreground">Create an account first, then add transactions to it.</p>
        ) : (
          <TransactionForm
            accounts={accounts.filter((a) => !a.isArchived)}
            categories={categories}
            defaultDate={todayString()}
          />
        )}
      </CardContent>
    </Card>
  );
}
