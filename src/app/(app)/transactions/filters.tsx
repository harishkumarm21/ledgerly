import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TRANSACTION_TYPE_LABELS, type TransactionFilters } from "@/lib/validations/transaction";
import { Routes } from "@/lib/routes";

type Props = {
  filters: TransactionFilters;
  accounts: { id: string; name: string }[];
  categories: { id: string; name: string; type: string }[];
};

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm dark:bg-input/30";

// A plain GET form: submitting puts the filters in the URL (?type=EXPENSE&q=...)
// → the page re-renders on the server with them. No client state, shareable, back button works.
export function Filters({ filters, accounts, categories }: Props) {
  return (
    <form method="get" action={Routes.transactions} className="grid gap-2 rounded-lg border bg-background p-3 sm:grid-cols-2 lg:grid-cols-6">
      <Input name="q" placeholder="Search notes" defaultValue={filters.q} className="lg:col-span-2" aria-label="Search notes" />

      <select name="type" defaultValue={filters.type ?? ""} className={selectClass} aria-label="Type">
        <option value="">All types</option>
        {Object.entries(TRANSACTION_TYPE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>

      <select name="accountId" defaultValue={filters.accountId ?? ""} className={selectClass} aria-label="Account">
        <option value="">All accounts</option>
        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>

      <select name="categoryId" defaultValue={filters.categoryId ?? ""} className={selectClass} aria-label="Category">
        <option value="">All categories</option>
        <option value="none">Uncategorised</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>

      <div className="flex gap-2">
        <Button type="submit" size="default" className="flex-1">Apply</Button>
        <Button asChild variant="outline"><Link href={Routes.transactions}>Reset</Link></Button>
      </div>

      <label className="flex items-center gap-2 text-sm text-muted-foreground lg:col-span-3">
        From <Input type="date" name="from" defaultValue={filters.from} />
      </label>
      <label className="flex items-center gap-2 text-sm text-muted-foreground lg:col-span-3">
        To <Input type="date" name="to" defaultValue={filters.to} />
      </label>
    </form>
  );
}
