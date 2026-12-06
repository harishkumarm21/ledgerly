"use client";

import { useActionState, useState, useTransition } from "react";
import { changePassword, deleteAccount, logoutOtherDevices, updateProfile } from "./actions";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { CURRENCIES } from "@/lib/money";

// Shared bits: field errors, a dismissible general error, a success message
function useFormFeedback<S extends { ok: boolean; error?: string; fieldErrors?: Record<string, string[] | undefined>; data?: unknown } | null>(state: S) {
  const [dismissed, setDismissed] = useState<S | null>(null);
  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError = state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;
  const success =
    state?.ok && state !== dismissed && state.data && typeof state.data === "object" && "message" in state.data
      ? String(state.data.message)
      : null;
  return { errors, generalError, success, onChange: () => setDismissed(state) };
}

function Feedback({ error, success }: { error?: string | null; success?: string | null }) {
  if (error) return <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{error}</p>;
  if (success) return <p className="rounded-md bg-green-500/10 p-2 text-sm text-green-700" role="status">{success}</p>;
  return null;
}

export function ProfileForm({ name, currency }: { name: string; currency: string }) {
  const [state, action, pending] = useActionState(updateProfile, null);
  const f = useFormFeedback(state);
  return (
    <form action={action} onChange={f.onChange} className="space-y-4">
      <FormField label="Name" name="name" autoComplete="name" defaultValue={state?.values?.name ?? name} errors={f.errors?.name} />
      <SelectField
        label="Currency" name="currency"
        options={CURRENCIES.map((c) => ({ value: c.code, label: c.label }))}
        defaultValue={state?.values?.currency ?? currency}
        errors={f.errors?.currency}
      />
      <Feedback error={f.generalError} success={f.success} />
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Save profile"}</Button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, null);
  const f = useFormFeedback(state);
  return (
    <form action={action} onChange={f.onChange} className="space-y-4">
      <FormField label="Current password" name="currentPassword" type="password" autoComplete="current-password" errors={f.errors?.currentPassword} />
      <FormField label="New password" name="newPassword" type="password" autoComplete="new-password" errors={f.errors?.newPassword} />
      <FormField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" errors={f.errors?.confirmPassword} />
      <Feedback error={f.generalError} success={f.success} />
      <Button type="submit" disabled={pending}>{pending ? "Updating..." : "Change password"}</Button>
    </form>
  );
}

export function LogoutOthersButton({ disabled }: { disabled: boolean }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="outline" disabled={disabled || pending}
        onClick={() => startTransition(async () => setMessage((await logoutOtherDevices()).message))}
      >
        Sign out other devices
      </Button>
      {message && <span className="text-sm text-muted-foreground" role="status">{message}</span>}
    </div>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(deleteAccount, null);
  const f = useFormFeedback(state);
  return (
    <form
      action={action}
      onChange={f.onChange}
      onSubmit={(e) => { if (!confirm("This permanently deletes your account and all data. Continue?")) e.preventDefault(); }}
      className="space-y-4"
    >
      <FormField
        label={`Type ${email} to confirm`} name="confirmEmail" autoComplete="off"
        defaultValue={state?.values?.confirmEmail} errors={f.errors?.confirmEmail}
      />
      <FormField label="Password" name="password" type="password" autoComplete="current-password" errors={f.errors?.password} />
      <Feedback error={f.generalError} success={null} />
      <Button type="submit" variant="destructive" disabled={pending}>{pending ? "Deleting..." : "Delete my account"}</Button>
    </form>
  );
}
