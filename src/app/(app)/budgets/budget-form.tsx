"use client";

import { useActionState, useState } from "react";
import { createBudget } from "./actions";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";

type Props = { month: string; categories: { id: string; name: string }[] };

export function BudgetForm({ month, categories }: Props) {
  const [state, formAction, pending] = useActionState(createBudget, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);
  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;

  if (categories.length === 0) {
    return <p className="text-sm text-muted-foreground">Every expense category has a budget this month.</p>;
  }

  return (
    <form action={formAction} onChange={() => setDismissed(state)} className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]">
      <input type="hidden" name="month" value={month} />
      <SelectField
        label="Category" name="categoryId"
        options={[{ value: "", label: "Select category" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
        defaultValue={state?.values?.categoryId ?? ""}
        errors={errors?.categoryId}
      />
      <FormField
        label="Monthly limit" name="amount" type="number" step="0.01" min="0.01" inputMode="decimal"
        defaultValue={state?.values?.amount}
        errors={errors?.amount}
      />
      <Button type="submit" disabled={pending} className="sm:mt-6">
        {pending ? "Adding..." : "Add budget"}
      </Button>
      {generalError && <p className="text-sm text-destructive sm:col-span-3">{generalError}</p>}
    </form>
  );
}
