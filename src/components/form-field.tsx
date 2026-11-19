"use client";
import { useState } from "react";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

type Props = React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  errors?: string[];
};

export function FormField({
  label,
  name,
  errors,
  onChange,
  ...inputProps
}: Props) {
  const [hidden, setHidden] = useState(false);
  const [prevErrors, setPreviousErrors] = useState(errors);

  if (errors !== prevErrors) {
    setPreviousErrors(errors);
    setHidden(false);
  }

  const error = hidden ? undefined : errors?.[0];

  const errorId = `${name}-error`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={!!errors?.length}
        aria-describedby={errors?.length ? errorId : undefined}
        onChange={(e) => {
          setHidden(true);
          onChange?.(e);
        }}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
