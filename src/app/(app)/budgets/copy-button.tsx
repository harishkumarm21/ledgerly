"use client";

import { useState, useTransition } from "react";
import { Copy } from "lucide-react";
import { copyPreviousMonth } from "./actions";
import { Button } from "@/components/ui/button";

export function CopyPreviousButton({ month }: { month: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      {message && <span className="text-xs text-muted-foreground">{message}</span>}
      <Button
        size="sm" variant="outline" disabled={pending}
        onClick={() => startTransition(async () => setMessage((await copyPreviousMonth(month)).message))}
      >
        <Copy /> Copy last month
      </Button>
    </div>
  );
}
