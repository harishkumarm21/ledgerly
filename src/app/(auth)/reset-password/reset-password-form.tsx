"use client";

import { useActionState, useState } from "react";
import { resetPassword } from "./action";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPassword, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);

  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;

  return (
    <form action={formAction} onChange={() => setDismissed(state)} className="space-y-4">
      {/* Travels with the form; never shown */}
      <input type="hidden" name="token" value={token} />

      <FormField
        label="New password" name="password" type="password" autoComplete="new-password"
        errors={errors?.password}
      />
      <FormField
        label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password"
        errors={errors?.confirmPassword}
      />

      {generalError && (
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{generalError}</p>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving..." : "Set new password"}
      </Button>
    </form>
  );
}