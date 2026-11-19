import type { CategoryType } from "@/generated/prisma/client";

export const DEFAULT_CATEGORIES: { name: string; type: CategoryType; color: string; icon: string }[] = [
  { name: "Salary", type: "INCOME", color: "#16a34a", icon: "briefcase" },
  { name: "Freelance", type: "INCOME", color: "#0d9488", icon: "laptop" },
  { name: "Other Income", type: "INCOME", color: "#65a30d", icon: "plus-circle" },
  { name: "Food", type: "EXPENSE", color: "#f97316", icon: "utensils" },
  { name: "Rent", type: "EXPENSE", color: "#dc2626", icon: "home" },
  { name: "Transport", type: "EXPENSE", color: "#2563eb", icon: "car" },
  { name: "Shopping", type: "EXPENSE", color: "#9333ea", icon: "shopping-bag" },
  { name: "Bills", type: "EXPENSE", color: "#ca8a04", icon: "receipt" },
  { name: "Health", type: "EXPENSE", color: "#e11d48", icon: "heart-pulse" },
  { name: "Entertainment", type: "EXPENSE", color: "#7c3aed", icon: "film" },
];