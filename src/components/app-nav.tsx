"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Wallet, Tags, ArrowLeftRight, PiggyBank, Repeat, Settings } from "lucide-react";
import { Routes } from "@/lib/routes";

const LINKS = [
  { href: Routes.dashboard, label: "Dashboard", icon: LayoutDashboard },
  { href: Routes.accounts, label: "Accounts", icon: Wallet },
  { href: Routes.transactions, label: "Transactions", icon: ArrowLeftRight },
  { href: Routes.categories, label: "Categories", icon: Tags },
  { href: Routes.budgets, label: "Budgets", icon: PiggyBank },
  { href: Routes.recurring, label: "Recurring", icon: Repeat },
  { href: Routes.settings, label: "Settings", icon: Settings },
];

// Client component only because it needs the current URL to highlight the active link
export function AppNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
