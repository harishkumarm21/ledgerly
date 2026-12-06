"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createAccount, updateAccount } from "./actions";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { ACCOUNT_TYPE_LABELS } from "@/lib/validations/account";
import { Routes } from "@/lib/routes";

// Plain, serializable props (no Prisma Decimal objects can cross to the client)
type Props = {
  account?: { id: string; name: string; type: string; openingBalance: string };
};

const TYPE_OPTIONS = Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => ({ value, label }));

export function AccountForm({ account }: Props) {
  const isEdit = !!account;
  const [state, formAction, pending] = useActionState(isEdit ? updateAccount : createAccount, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);

  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;
  const values = state?.values;

  return (
    <form action={formAction} onChange={() => setDismissed(state)} className="space-y-4">
      {isEdit && <input type="hidden" name="id" value={account.id} />}

      <FormField
        label="Name" name="name" placeholder="HDFC Savings" autoComplete="off"
        defaultValue={values?.name ?? account?.name}
        errors={errors?.name}
      />
      <SelectField
        label="Type" name="type" options={TYPE_OPTIONS}
        defaultValue={values?.type ?? account?.type ?? "BANK"}
        errors={errors?.type}
      />
      <FormField
        label="Opening balance" name="openingBalance" type="number" step="0.01" inputMode="decimal"
        defaultValue={values?.openingBalance ?? account?.openingBalance ?? "0"}
        errors={errors?.openingBalance}
      />
      <p className="-mt-2 text-xs text-muted-foreground">
        The balance when you start tracking. Use a negative number for credit card debt.
      </p>

      {generalError && (
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{generalError}</p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : isEdit ? "Save changes" : "Create account"}
        </Button>
        <Button asChild variant="outline">
          <Link href={Routes.accounts}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
