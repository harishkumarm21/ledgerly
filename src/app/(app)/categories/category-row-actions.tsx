"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteCategory } from "./actions";
import { Button } from "@/components/ui/button";
import { Routes } from "@/lib/routes";

type Props = { id: string; name: string; transactions: number; budgets: number };

export function CategoryRowActions({ id, name, transactions, budgets }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleDelete() {
    const warning =
      transactions || budgets
        ? `\n\n${transactions} transaction(s) will become "Uncategorised" and ${budgets} budget(s) will be removed.`
        : "";
    if (!confirm(`Delete "${name}"?${warning}`)) return;

    setError(null);
    startTransition(async () => {
      const result = await deleteCategory(id);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <div className="flex items-center gap-1">
      <Button asChild size="sm" variant="ghost">
        <Link href={Routes.editCategory(id)}>Edit</Link>
      </Button>
      <Button size="sm" variant="ghost" className="text-destructive" disabled={pending} onClick={handleDelete}>
        Delete
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}
