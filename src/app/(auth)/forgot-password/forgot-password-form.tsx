"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { forgotPassword } from "./action";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Routes } from "@/lib/routes";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPassword, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);

  // Success → replace the form with the message
  if (state?.ok) {
    return (
      <div className="space-y-4">
        <p className="rounded-md bg-green-500/10 p-3 text-sm text-green-700">{state.data.message}</p>
        <Link href={Routes.login} className="block text-center text-sm underline">Back to log in</Link>
      </div>
    );
  }

  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;

  return (
    <form action={formAction} onChange={() => setDismissed(state)} className="space-y-4">
      <FormField
        label="Email" name="email" type="email" autoComplete="email"
        defaultValue={state?.values?.email}
        errors={errors?.email}
      />

      {generalError && (
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{generalError}</p>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending..." : "Send reset link"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href={Routes.login} className="font-medium text-foreground underline">Log in</Link>
      </p>
    </form>
  );
}