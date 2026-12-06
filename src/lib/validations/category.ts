import { z } from "zod";
import { CategoryType } from "@/generated/prisma/enums";
import { ICON_NAMES } from "@/lib/category-icons";

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  INCOME: "Income",
  EXPENSE: "Expense",
};

const base = {
  name: z.string().trim().min(1, "Name is required").max(40, "Name is too long"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour"),
  icon: z.string().refine((v) => ICON_NAMES.includes(v), "Pick an icon"),
};

export const categorySchema = z.object({
  ...base,
  type: z.enum(CategoryType, { error: "Choose income or expense" }),
});

// Type is fixed after creation: changing it would mislabel existing transactions
export const updateCategorySchema = z.object({
  ...base,
  id: z.string().min(1),
});
