"use client";

import { useState, useTransition } from "react";
import { deleteRecurring, runRecurringNow, setRecurringActive } from "./actions";
import { Button } from "@/components/ui/button";

export function RuleActions({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="outline" disabled={pending} onClick={() => startTransition(async () => { await setRecurringActive(id, !isActive); })}>
        {isActive ? "Pause" : "Resume"}
      </Button>
      <Button
        size="sm" variant="ghost" className="text-destructive" disabled={pending}
        onClick={() => { if (confirm("Delete this rule? Transactions it already created are kept.")) startTransition(async () => { await deleteRecurring(id); }); }}
      >
        Delete
      </Button>
    </div>
  );
}

export function RunNowButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      {message && <span className="text-xs text-muted-foreground" role="status">{message}</span>}
      <Button size="sm" variant="outline" disabled={pending} onClick={() => startTransition(async () => setMessage((await runRecurringNow()).message))}>
        {pending ? "Running..." : "Run now"}
      </Button>
    </div>
  );
}
