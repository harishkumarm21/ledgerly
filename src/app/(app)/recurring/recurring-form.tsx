"use client";

import { useActionState, useState } from "react";
import { createRecurring } from "./actions";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { TRANSACTION_TYPE_LABELS } from "@/lib/validations/transaction";
import { FREQUENCY_LABELS } from "@/lib/validations/recurring";

type Props = {
  accounts: { id: string; name: string }[];
  categories: { id: string; name: string; type: string }[];
  defaultDate: string;
};

const TYPES = Object.entries(TRANSACTION_TYPE_LABELS) as [keyof typeof TRANSACTION_TYPE_LABELS, string][];

export function RecurringForm({ accounts, categories, defaultDate }: Props) {
  const [state, action, pending] = useActionState(createRecurring, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);
  const v = state?.values;
  const [type, setType] = useState(v?.type ?? "EXPENSE");

  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError = state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;
  const accountOptions = [{ value: "", label: "Select account" }, ...accounts.map((a) => ({ value: a.id, label: a.name }))];

  return (
    <form action={action} onChange={() => setDismissed(state)} className="space-y-4">
      <input type="hidden" name="type" value={type} />
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Type">
        {TYPES.map(([value, label]) => (
          <button
            key={value} type="button" role="radio" aria-checked={type === value} onClick={() => setType(value)}
            className={`rounded-md py-1.5 text-sm font-medium ${type === value ? "bg-background shadow-sm" : "text-muted-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Amount" name="amount" type="number" step="0.01" min="0.01" defaultValue={v?.amount} errors={errors?.amount} />
        <SelectField
          label="Repeats" name="frequency"
          options={Object.entries(FREQUENCY_LABELS).map(([value, label]) => ({ value, label }))}
          defaultValue={v?.frequency ?? "MONTHLY"} errors={errors?.frequency}
        />
        <FormField label="First date" name="startDate" type="date" defaultValue={v?.startDate ?? defaultDate} errors={errors?.startDate} />
        <FormField label="End date (optional)" name="endDate" type="date" defaultValue={v?.endDate} errors={errors?.endDate} />
      </div>

      <SelectField
        label={type === "TRANSFER" ? "From account" : "Account"} name="accountId" options={accountOptions}
        defaultValue={v?.accountId ?? ""} errors={errors?.accountId}
      />
      {type === "TRANSFER" ? (
        <SelectField key="to" label="To account" name="toAccountId" options={accountOptions} defaultValue={v?.toAccountId ?? ""} errors={errors?.toAccountId} />
      ) : (
        <SelectField
          key={`cat-${type}`} label="Category" name="categoryId"
          options={[{ value: "", label: "Select category" }, ...categories.filter((c) => c.type === type).map((c) => ({ value: c.id, label: c.name }))]}
          defaultValue={v?.categoryId ?? ""} errors={errors?.categoryId}
        />
      )}
      <FormField label="Note (optional)" name="note" placeholder="House rent" defaultValue={v?.note} errors={errors?.note} />

      {generalError && <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{generalError}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Create recurring"}</Button>
    </form>
  );
}
