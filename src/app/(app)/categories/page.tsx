import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { getCategoriesWithCounts } from "@/lib/data/categories";
import { CategoryIcon } from "@/lib/category-icons";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryRowActions } from "./category-row-actions";

export const metadata = { title: "Categories · Ledgerly" };

export default async function CategoriesPage() {
  const user = await requireUser();
  const categories = await getCategoriesWithCounts(user.id);

  const groups = [
    { title: "Expense", items: categories.filter((c) => c.type === "EXPENSE") },
    { title: "Income", items: categories.filter((c) => c.type === "INCOME") },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Categories</h1>
          <p className="text-sm text-muted-foreground">Group your transactions for reports and budgets.</p>
        </div>
        <Button asChild>
          <Link href={Routes.newCategory}><Plus /> New category</Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {groups.map((group) => (
          <Card key={group.title}>
            <CardHeader>
              <CardTitle className="text-base">
                {group.title} <span className="font-normal text-muted-foreground">({group.items.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {group.items.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No {group.title.toLowerCase()} categories yet.</p>
              ) : (
                <ul className="divide-y">
                  {group.items.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: c.color }}
                        >
                          <CategoryIcon name={c.icon} className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{c.name}</p>
                          <p className="text-xs text-muted-foreground">{c._count.transactions} transaction(s)</p>
                        </div>
                      </div>
                      <CategoryRowActions
                        id={c.id} name={c.name}
                        transactions={c._count.transactions} budgets={c._count.budgets}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
