import { NextRequest, NextResponse } from "next/server";
import { Routes } from "./lib/routes";
import { SESSION_COOKIE } from "./lib/auth/constants";

const PROTECTED_PAGES = [
  Routes.dashboard,
  Routes.settings,
  Routes.accounts,
  Routes.budgets,
  Routes.transactions,
  Routes.categories,
  Routes.recurring,
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isProtected = PROTECTED_PAGES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (isProtected && !hasSession) {
    const url = new URL(Routes.login, request.url);
    url.searchParams.set("next", pathname); // remember where they wanted to go
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // skip static files, images and favicon
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
