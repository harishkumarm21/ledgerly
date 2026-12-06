"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createCategory, updateCategory } from "./actions";
import { FormField } from "@/components/form-field";
import { SelectField } from "@/components/select-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CATEGORY_ICONS, ICON_NAMES } from "@/lib/category-icons";
import { CATEGORY_TYPE_LABELS } from "@/lib/validations/category";
import { Routes } from "@/lib/routes";

type Props = {
  category?: { id: string; name: string; type: string; color: string; icon: string };
};

const TYPE_OPTIONS = Object.entries(CATEGORY_TYPE_LABELS).map(([value, label]) => ({ value, label }));

export function CategoryForm({ category }: Props) {
  const isEdit = !!category;
  const [state, formAction, pending] = useActionState(isEdit ? updateCategory : createCategory, null);
  const [dismissed, setDismissed] = useState<typeof state>(null);

  const values = state?.values;
  // Controlled so the preview updates live
  const [icon, setIcon] = useState(values?.icon ?? category?.icon ?? "tag");
  const [color, setColor] = useState(values?.color ?? category?.color ?? "#64748b");

  const errors = state?.ok === false ? state.fieldErrors : undefined;
  const generalError =
    state?.ok === false && !state.fieldErrors && state !== dismissed ? state.error : null;

  return (
    <form action={formAction} onChange={() => setDismissed(state)} className="space-y-4">
      {isEdit && <input type="hidden" name="id" value={category.id} />}
      <input type="hidden" name="icon" value={icon} />

      <FormField
        label="Name" name="name" placeholder="Groceries" autoComplete="off"
        defaultValue={values?.name ?? category?.name}
        errors={errors?.name}
      />

      {isEdit ? (
        <p className="text-sm text-muted-foreground">
          Type: <b>{CATEGORY_TYPE_LABELS[category.type as keyof typeof CATEGORY_TYPE_LABELS]}</b> (can't be changed)
        </p>
      ) : (
        <SelectField
          label="Type" name="type" options={TYPE_OPTIONS}
          defaultValue={values?.type ?? "EXPENSE"}
          errors={errors?.type}
        />
      )}

      <div className="space-y-1.5">
        <Label htmlFor="color">Colour</Label>
        <div className="flex items-center gap-3">
          <input
            id="color" name="color" type="color" value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-8 w-14 cursor-pointer rounded border bg-transparent"
          />
          <span className="text-sm text-muted-foreground">{color}</span>
        </div>
        {errors?.color && <p className="text-sm text-destructive">{errors.color[0]}</p>}
      </div>

      <div className="space-y-1.5">
        <Label>Icon</Label>
        <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Icon">
          {ICON_NAMES.map((name) => {
            const Icon = CATEGORY_ICONS[name];
            const selected = name === icon;
            return (
              <button
                key={name} type="button" role="radio" aria-checked={selected} aria-label={name}
                onClick={() => setIcon(name)}
                className={`flex aspect-square items-center justify-center rounded-md border ${
                  selected ? "border-transparent text-white" : "hover:bg-muted"
                }`}
                style={selected ? { backgroundColor: color } : undefined}
              >
                <Icon className="size-4" />
              </button>
            );
          })}
        </div>
        {errors?.icon && <p className="text-sm text-destructive">{errors.icon[0]}</p>}
      </div>

      {generalError && (
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{generalError}</p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : isEdit ? "Save changes" : "Create category"}
        </Button>
        <Button asChild variant="outline">
          <Link href={Routes.categories}>Cancel</Link>
        </Button>
      </div>
    </form>
  );
}
