import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AccountForm } from "../account-form";

export const metadata = { title: "New account · Ledgerly" };

export default function NewAccountPage() {
  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">New account</CardTitle>
      </CardHeader>
      <CardContent>
        <AccountForm />
      </CardContent>
    </Card>
  );
}
