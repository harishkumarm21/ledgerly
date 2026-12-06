"use client";

import { useState, useTransition } from "react";
import { resendVerification } from "@/app/(app)/dashboard/actions";
import { Button } from "@/components/ui/button";

export function VerifyEmailBanner({ email }: { email: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function handleResend() {
    startTransition(async () => {
      const result = await resendVerification();
      setMessage(result.message);
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
      <p>
        Please verify <b>{email}</b>. {message && <span className="block sm:inline">{message}</span>}
      </p>
      <Button size="sm" variant="outline" onClick={handleResend} disabled={pending}>
        {pending ? "Sending..." : "Resend email"}
      </Button>
    </div>
  );
}