"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteBudget, updateBudgetAmount } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/lib/category-icons";

type Props = {
  id: string;
  category: { name: string; color: string; icon: string };
  amount: string;      // plain strings: Decimals can't cross to the client
  amountLabel: string;
  spentLabel: string;
  remainingLabel: string;
  percent: number;
  status: "ok" | "warning" | "over";
};

const BAR = { ok: "bg-green-500", warning: "bg-amber-500", over: "bg-destructive" };
const TEXT = { ok: "text-muted-foreground", warning: "text-amber-600", over: "text-destructive" };

export function BudgetRow(p: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(p.amount);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateBudgetAmount(p.id, value);
      if (result.ok) setEditing(false);
      else setError(result.message);
    });
  }

  return (
    <li className="space-y-2 py-4">
      <div className="flex items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-white" style={{ backgroundColor: p.category.color }}>
          <CategoryIcon name={p.category.icon} className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{p.category.name}</p>
          <p className={`text-xs ${TEXT[p.status]}`}>
            {p.spentLabel} of {p.amountLabel} ·{" "}
            {p.status === "over" ? `${p.remainingLabel} over` : `${p.remainingLabel} left`}
          </p>
        </div>

        {editing ? (
          <div className="flex items-center gap-1">
            <Input
              type="number" step="0.01" min="0.01" value={value} aria-label="Monthly limit"
              onChange={(e) => setValue(e.target.value)} className="w-28"
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
            <Button size="sm" onClick={save} disabled={pending}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setValue(p.amount); setError(null); }}>Cancel</Button>
          </div>
        ) : (
          <div className="flex gap-1">
            <Button size="icon-sm" variant="ghost" aria-label="Edit limit" onClick={() => setEditing(true)}><Pencil /></Button>
            <Button
              size="icon-sm" variant="ghost" aria-label="Delete budget" className="text-destructive" disabled={pending}
              onClick={() => {
                if (confirm(`Delete the ${p.category.name} budget?`)) startTransition(async () => { await deleteBudget(p.id); });
              }}
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </div>

      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar" aria-valuenow={Math.round(p.percent)} aria-valuemin={0} aria-valuemax={100}
        aria-label={`${p.category.name} budget used`}
      >
        <div className={`h-full ${BAR[p.status]}`} style={{ width: `${Math.min(p.percent, 100)}%` }} />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </li>
  );
}
