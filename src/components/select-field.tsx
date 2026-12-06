"use client";

import { useState } from "react";
import { Label } from "./ui/label";

type Option = { value: string; label: string };

type Props = React.ComponentProps<"select"> & {
  label: string;
  name: string;
  options: Option[];
  errors?: string[];
};

// Same idea as FormField, for a native <select> (no extra library needed)
export function SelectField({ label, name, options, errors, onChange, ...selectProps }: Props) {
  const [hidden, setHidden] = useState(false);
  const [prevErrors, setPrevErrors] = useState(errors);

  if (errors !== prevErrors) {
    setPrevErrors(errors);
    setHidden(false);
  }

  const error = hidden ? undefined : errors?.[0];
  const errorId = `${name}-error`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <select
        id={name}
        name={name}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          setHidden(true);
          onChange?.(e);
        }}
        className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30"
        {...selectProps}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
