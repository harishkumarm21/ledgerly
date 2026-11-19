"use client";

import { useActionState, useState } from "react";
import { register } from "./action";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Routes } from "@/lib/routes";

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(register, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed
      ? state.error
      : null;

  const errors = state?.ok === false ? state.fieldErrors : undefined;

  return (
    <form
      action={formAction}
      onChange={() => setDismissed(state)}
      className="space-y-4"
    >
      <FormField
        label="Name"
        name="name"
        autoComplete="name"
        defaultValue={state?.values?.name}
        errors={errors?.name}
      />

      <FormField
        label="Email"
        name="email"
        autoComplete="email"
        type="email"
        defaultValue={state?.values?.email}
        errors={errors?.email}
      />

      <FormField
        label="Password"
        name="password"
        autoComplete="new-password"
        type="password"
        errors={errors?.password}
      />

      <FormField
        label="Confirm password"
        name="confirmPassword"
        autoComplete="new-password"
        type="password"
        errors={errors?.confirmPassword}
      />

      {generalError && (
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
          {generalError}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating Account" : "Create Account"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?
        <Link
          href={Routes.login}
          className="font-medium underline text-foreground"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
