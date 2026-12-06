"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteAccount, setAccountArchived } from "./actions";
import { Button } from "@/components/ui/button";
import { Routes } from "@/lib/routes";

export function AccountRowActions({ id, isArchived }: { id: string; isArchived: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<{ ok: boolean; message: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-1">
        <Button asChild size="sm" variant="outline">
          <Link href={Routes.editAccount(id)}>Edit</Link>
        </Button>
        <Button
          size="sm" variant="outline" disabled={pending}
          onClick={() => run(() => setAccountArchived(id, !isArchived))}
        >
          {isArchived ? "Restore" : "Archive"}
        </Button>
        <Button
          size="sm" variant="destructive" disabled={pending}
          onClick={() => {
            if (confirm("Delete this account permanently?")) run(() => deleteAccount(id));
          }}
        >
          Delete
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
