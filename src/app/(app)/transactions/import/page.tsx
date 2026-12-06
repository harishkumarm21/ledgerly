import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Routes } from "@/lib/routes";
import { ImportForm } from "./import-form";

export const metadata = { title: "Import transactions · Ledgerly" };

export default function ImportPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Import transactions</CardTitle>
          <CardDescription>Upload a CSV (max 1 MB, 2,000 rows). All rows are checked first; nothing is saved if any row has an error.</CardDescription>
        </CardHeader>
        <CardContent><ImportForm /></CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">File format</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">{`date,type,amount,account,to_account,category,note
2026-12-01,EXPENSE,250.50,HDFC Savings,,Food,Lunch
2026-12-01,INCOME,65000,HDFC Savings,,Salary,
2026-12-02,TRANSFER,5000,HDFC Savings,Cash,,ATM`}</pre>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li><b>Required:</b> date (YYYY-MM-DD or DD/MM/YYYY), type, amount, account.</li>
            <li>Account and category names must already exist (case doesn&apos;t matter).</li>
            <li>Transfers need <code>to_account</code>; category is optional for income/expense.</li>
            <li>
              Tip: <Link href={Routes.exportTransactions} className="underline">export your transactions</Link> to get a file in exactly this format.
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
