import type { Prisma } from "@/generated/prisma/client";

type Amount = Prisma.Decimal | number | string;

// ₹1,23,456.78 style (Indian grouping), works for any currency code
export function formatMoney(amount: Amount, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}
