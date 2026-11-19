import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const DEMO_EMAIL = "demo@ledgerly.dev";

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function firstOfMonth(date = new Date()) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), 1));
}

async function main() {
  // 1. Idempotent: remove old demo data (cascade deletes everything owned)
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });

  // 2. User + accounts + categories in ONE nested write
  const user = await prisma.user.create({
    data: {
      name: "Demo User",
      email: DEMO_EMAIL,
      passwordHash: await bcrypt.hash("password123", 10),
      emailVerified: new Date(),
      accounts: {
        create: [
          { name: "HDFC Savings", type: "BANK", openingBalance: 50000 },
          { name: "Cash", type: "CASH", openingBalance: 2000 },
          { name: "ICICI Credit Card", type: "CREDIT_CARD", openingBalance: 0 },
        ],
      },
      categories: {
        create: [
          { name: "Salary", type: "INCOME", color: "#16a34a", icon: "briefcase" },
          { name: "Freelance", type: "INCOME", color: "#0d9488", icon: "laptop" },
          { name: "Food", type: "EXPENSE", color: "#f97316", icon: "utensils" },
          { name: "Rent", type: "EXPENSE", color: "#dc2626", icon: "home" },
          { name: "Transport", type: "EXPENSE", color: "#2563eb", icon: "car" },
          { name: "Shopping", type: "EXPENSE", color: "#9333ea", icon: "shopping-bag" },
          { name: "Bills", type: "EXPENSE", color: "#ca8a04", icon: "receipt" },
        ],
      },
    },
    include: { accounts: true, categories: true },
  });

  // 3. Lookups by name (avoid hardcoded ids)
  const acc = Object.fromEntries(user.accounts.map((a) => [a.name, a.id]));
  const cat = Object.fromEntries(user.categories.map((c) => [c.name, c.id]));

  // 4. Transactions across the last 60 days
  const transactions = [];
  for (let i = 0; i < 60; i++) {
    transactions.push({
      userId: user.id,
      type: "EXPENSE" as const,
      amount: 150 + ((i * 37) % 400),               // deterministic "random" 150–549
      date: daysAgo(i),
      accountId: i % 3 === 0 ? acc["Cash"] : acc["HDFC Savings"],
      categoryId: i % 4 === 0 ? cat["Transport"] : cat["Food"],
      note: i % 4 === 0 ? "Auto / metro" : "Meals",
    });
  }
  for (const m of [0, 30]) {
    transactions.push(
      { userId: user.id, type: "INCOME" as const, amount: 65000, date: daysAgo(m + 1),
        accountId: acc["HDFC Savings"], categoryId: cat["Salary"], note: "Monthly salary" },
      { userId: user.id, type: "EXPENSE" as const, amount: 15000, date: daysAgo(m + 2),
        accountId: acc["HDFC Savings"], categoryId: cat["Rent"], note: "House rent" },
      { userId: user.id, type: "EXPENSE" as const, amount: 3200, date: daysAgo(m + 5),
        accountId: acc["ICICI Credit Card"], categoryId: cat["Shopping"], note: "Clothes" },
    );
  }
  // A transfer: no category, has toAccountId
  transactions.push({
    userId: user.id, type: "TRANSFER" as const, amount: 5000, date: daysAgo(3),
    accountId: acc["HDFC Savings"], toAccountId: acc["Cash"], note: "ATM withdrawal",
  });

  await prisma.transaction.createMany({ data: transactions });

  // 5. Budgets for the current month
  await prisma.budget.createMany({
    data: [
      { userId: user.id, categoryId: cat["Food"], amount: 8000, month: firstOfMonth() },
      { userId: user.id, categoryId: cat["Transport"], amount: 2000, month: firstOfMonth() },
      { userId: user.id, categoryId: cat["Shopping"], amount: 5000, month: firstOfMonth() },
    ],
  });

  console.log(`🌱 Seeded ${DEMO_EMAIL}: 3 accounts, 7 categories, ${transactions.length} transactions, 3 budgets`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());