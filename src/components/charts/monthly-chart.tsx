"use client";

import { useState } from "react";

export type MonthPoint = {
  label: string;        // "Dec"
  fullLabel: string;    // "December 2026"
  income: number;
  expense: number;
  incomeText: string;   // formatted on the server ("₹65,000.00")
  expenseText: string;
};

// Categorical slots 1 + 2 from the validated palette (light / dark steps).
// Not green/red: those are reserved for status (good/bad), and income vs expense is identity.
const INCOME = "bg-[#257de0] dark:bg-[#338ced]";
const EXPENSE = "bg-[#f47230] dark:bg-[#e76624]";

export function MonthlyChart({ data, axisMax, axisLabels }: {
  data: MonthPoint[];
  axisMax: number;        // a "nice" top value (e.g. 80,000)
  axisLabels: string[];   // formatted gridline labels, top → bottom
}) {
  const [active, setActive] = useState<number | null>(null);
  const pct = (v: number) => (axisMax ? (v / axisMax) * 100 : 0);

  return (
    <div className="space-y-3">
      {/* Legend: always present for 2 series, so identity is never colour-only */}
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${INCOME}`} />Income</span>
        <span className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${EXPENSE}`} />Expense</span>
      </div>

      <div className="relative flex h-56 gap-2">
        {/* Y axis + recessive gridlines */}
        <div className="flex w-16 shrink-0 flex-col justify-between pb-6 text-right text-[11px] text-muted-foreground tabular-nums">
          {axisLabels.map((l, i) => <span key={i} className="-translate-y-1/2 leading-none">{l}</span>)}
        </div>

        <div className="relative flex-1">
          <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            {axisLabels.map((_, i) => <div key={i} className="border-t border-border/60" />)}
          </div>

          <div className="absolute inset-x-0 top-0 bottom-0 flex">
            {data.map((d, i) => (
              <div
                key={d.label}
                tabIndex={0}
                aria-label={`${d.fullLabel}: income ${d.incomeText}, expense ${d.expenseText}`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="group relative flex flex-1 flex-col outline-none" // whole column = hit target (bigger than the bars)
              >
                <div className={`flex flex-1 items-end justify-center gap-0.5 rounded-md pb-0 ${active === i ? "bg-muted/60" : ""}`}>
                  <div className={`w-[30%] max-w-6 rounded-t ${INCOME}`} style={{ height: `${pct(d.income)}%` }} />
                  <div className={`w-[30%] max-w-6 rounded-t ${EXPENSE}`} style={{ height: `${pct(d.expense)}%` }} />
                </div>
                <span className="h-6 pt-1.5 text-center text-[11px] text-muted-foreground">{d.label}</span>

                {active === i && (
                  <div className="pointer-events-none absolute top-1 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="mb-1 font-medium">{d.fullLabel}</p>
                    <p className="flex items-center gap-2"><span className={`h-0.5 w-3 ${INCOME}`} /><b className="tabular-nums">{d.incomeText}</b> Income</p>
                    <p className="flex items-center gap-2"><span className={`h-0.5 w-3 ${EXPENSE}`} /><b className="tabular-nums">{d.expenseText}</b> Expense</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Table view: every value reachable without hover or colour */}
      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-muted-foreground">Show as table</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-muted-foreground"><tr><th className="py-1 font-normal">Month</th><th className="font-normal">Income</th><th className="font-normal">Expense</th></tr></thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-t"><td className="py-1">{d.fullLabel}</td><td className="tabular-nums">{d.incomeText}</td><td className="tabular-nums">{d.expenseText}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
