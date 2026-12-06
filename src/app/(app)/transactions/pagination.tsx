import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Routes } from "@/lib/routes";

type Props = {
  page: number;
  pageCount: number;
  params: Record<string, string | undefined>; // current filters, kept in page links
};

function hrefFor(params: Props["params"], page: number) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) qs.set(key, value);
  if (page > 1) qs.set("page", String(page));
  const s = qs.toString();
  return s ? `${Routes.transactions}?${s}` : Routes.transactions;
}

export function Pagination({ page, pageCount, params }: Props) {
  if (pageCount <= 1) return null;
  return (
    <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
      <span className="text-muted-foreground">Page {page} of {pageCount}</span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button asChild size="sm" variant="outline"><Link href={hrefFor(params, page - 1)}>Previous</Link></Button>
        ) : (
          <Button size="sm" variant="outline" disabled>Previous</Button>
        )}
        {page < pageCount ? (
          <Button asChild size="sm" variant="outline"><Link href={hrefFor(params, page + 1)}>Next</Link></Button>
        ) : (
          <Button size="sm" variant="outline" disabled>Next</Button>
        )}
      </div>
    </nav>
  );
}
