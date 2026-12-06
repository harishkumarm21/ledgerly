import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { getAccount } from "@/lib/data/accounts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AccountForm } from "../../account-form";

export const metadata = { title: "Edit account · Ledgerly" };

export default async function EditAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const account = await getAccount(user.id, id);
  if (!account) notFound(); // someone else's id or a deleted one → 404

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Edit account</CardTitle>
      </CardHeader>
      <CardContent>
        <AccountForm
          account={{
            id: account.id,
            name: account.name,
            type: account.type,
            openingBalance: account.openingBalance.toString(), // Decimal → string for the client
          }}
        />
      </CardContent>
    </Card>
  );
}
