"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createTransaction, updateTransaction } from "./actions";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { TRANSACTION_TYPE_LABELS } from "@/lib/validations/transaction";
import { Routes } from "@/lib/routes";

type Option = { id: string; name: string };
type Props = {
  accounts: Option[];
  categories: (Option & { type: string })[];
  defaultDate: string;
  transaction?: {
    id: string; type: string; amount: string; date: string;
    accountId: string; toAccountId: string; categoryId: string; note: string;
  };
};

const TYPES = Object.entries(TRANSACTION_TYPE_LABELS) as [keyof typeof TRANSACTION_TYPE_LABELS, string][];

export function TransactionForm({ accounts, categories, defaultDate, transaction }: Props) {
  const isEdit = !!transaction;
  const [state, formAction, pending] = useActionState(isEdit ? updateTransaction : createTransaction, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);
  const v = state?.values;

  // Type drives which fields show → controlled
  const [type, setType] = useState(v?.type ?? transaction?.type ?? "EXPENSE");

  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;

  const accountOptions = [{ value: "", label: "Select account" }, ...accounts.map((a) => ({ value: a.id, label: a.name }))];
  const categoryOptions = [
    { value: "", label: "Select category" },
    ...categories.filter((c) => c.type === type).map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <form action={formAction} onChange={() => setDismissed(state)} className="space-y-4">
      {isEdit && <input type="hidden" name="id" value={transaction.id} />}
      <input type="hidden" name="type" value={type} />

      {/* Segmented type switch */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Type">
        {TYPES.map(([value, label]) => (
          <button
            key={value} type="button" role="radio" aria-checked={type === value}
            onClick={() => setType(value)}
            className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
              type === value ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Amount" name="amount" type="number" step="0.01" min="0.01" inputMode="decimal"
          defaultValue={v?.amount ?? transaction?.amount}
          errors={errors?.amount}
        />
        <FormField
          label="Date" name="date" type="date"
          defaultValue={v?.date ?? transaction?.date ?? defaultDate}
          errors={errors?.date}
        />
      </div>

      <SelectField
        label={type === "TRANSFER" ? "From account" : "Account"} name="accountId" options={accountOptions}
        defaultValue={v?.accountId ?? transaction?.accountId ?? ""}
        errors={errors?.accountId}
      />

      {type === "TRANSFER" ? (
        <SelectField
          key="to" label="To account" name="toAccountId" options={accountOptions}
          defaultValue={v?.toAccountId ?? transaction?.toAccountId ?? ""}
          errors={errors?.toAccountId}
        />
      ) : (
        <SelectField
          key={`cat-${type}`} // remount when type changes → resets the selected category
          label="Category" name="categoryId" options={categoryOptions}
          defaultValue={v?.categoryId ?? transaction?.categoryId ?? ""}
          errors={errors?.categoryId}
        />
      )}

      <FormField
        label="Note (optional)" name="note" placeholder="Lunch with team" autoComplete="off"
        defaultValue={v?.note ?? transaction?.note}
        errors={errors?.note}
      />

      {generalError && (
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{generalError}</p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : isEdit ? "Save changes" : "Add transaction"}
        </Button>
        <Button asChild variant="outline">
          <Link href={Routes.transactions}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
