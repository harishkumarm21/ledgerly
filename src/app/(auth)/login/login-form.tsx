"use client";

import { useActionState, useState } from "react";
import { login } from "./action";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Routes } from "@/lib/routes";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);
  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed
      ? state.error
      : null;

  return (
    <form
      action={formAction}
      onChange={() => setDismissed(state)}
      className="space-y-4"
    >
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
        autoComplete="current-password"
        type="password"
        errors={errors?.password}
      />

      <div className="text-right">
        <Link
          href={Routes.forgotPassword}
          className="text-sm text-muted-foreground underline"
        >
          Forgot password?
        </Link>
      </div>

      {generalError && (
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
          {generalError}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Logging in..." : "Log in"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        No account?
        <Link
          href={Routes.register}
          className="font-medium underline text-foreground"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}
