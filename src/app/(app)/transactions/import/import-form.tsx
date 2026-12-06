"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importTransactions } from "./actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Routes } from "@/lib/routes";

export function ImportForm() {
  const [state, action, pending] = useActionState(importTransactions, null);

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="file">CSV file</Label>
        <input
          id="file" name="file" type="file" accept=".csv,text/csv" required
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-sm"
        />
      </div>

      {state && state.imported > 0 && (
        <p className="rounded-md bg-green-500/10 p-3 text-sm text-green-700" role="status">
          Imported {state.imported} transaction(s).{" "}
          <Link href={Routes.transactions} className="underline">View transactions</Link>
        </p>
      )}

      {state && state.errors.length > 0 && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          <p className="font-medium">Nothing was imported. Fix these and try again:</p>
          <ul className="mt-1 list-disc pl-5">
            {state.errors.slice(0, 20).map((e) => <li key={e}>{e}</li>)}
          </ul>
          {state.errors.length > 20 && <p className="mt-1">…and {state.errors.length - 20} more.</p>}
        </div>
      )}

      <Button type="submit" disabled={pending}>{pending ? "Importing..." : "Import"}</Button>
    </form>
  );
}
