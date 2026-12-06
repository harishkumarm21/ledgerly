"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteTransaction } from "./actions";
import { Button } from "@/components/ui/button";
import { Routes } from "@/lib/routes";

export function TransactionRowActions({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex justify-end gap-1">
      <Button asChild size="icon-sm" variant="ghost" aria-label="Edit">
        <Link href={Routes.editTransaction(id)}><Pencil /></Link>
      </Button>
      <Button
        size="icon-sm" variant="ghost" aria-label="Delete" className="text-destructive" disabled={pending}
        onClick={() => {
          if (!confirm("Delete this transaction?")) return;
          startTransition(async () => {
            const result = await deleteTransaction(id);
            if (!result.ok) alert(result.message);
          });
        }}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
