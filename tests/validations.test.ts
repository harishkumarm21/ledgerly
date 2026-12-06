import { describe, expect, it } from "vitest";
import { registerSchema } from "@/lib/validations/auth";
import { accountSchema } from "@/lib/validations/account";
import { parseFilters, transactionSchema } from "@/lib/validations/transaction";
import { changePasswordSchema } from "@/lib/validations/settings";

const errorsOf = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.path.join("."));

describe("registerSchema", () => {
  it("trims and lowercases the email", () => {
    const r = registerSchema.parse({ name: " Harish ", email: "  Harish@Mail.COM ", password: "password123", confirmPassword: "password123" });
    expect(r.email).toBe("harish@mail.com");
    expect(r.name).toBe("Harish");
  });

  it("rejects mismatched passwords on confirmPassword", () => {
    const r = registerSchema.safeParse({ name: "Harish", email: "a@b.com", password: "password123", confirmPassword: "nope12345" });
    expect(errorsOf(r)).toEqual(["confirmPassword"]);
  });
});

describe("money", () => {
  it("allows 2 decimals, rejects 3", () => {
    expect(accountSchema.safeParse({ name: "Cash", type: "CASH", openingBalance: "10.55" }).success).toBe(true);
    expect(errorsOf(accountSchema.safeParse({ name: "Cash", type: "CASH", openingBalance: "10.555" }))).toEqual(["openingBalance"]);
  });
});

describe("transactionSchema", () => {
  const base = { amount: "250", date: "2026-12-06", accountId: "a1", note: "" };

  it("requires a category for expenses", () => {
    expect(errorsOf(transactionSchema.safeParse({ ...base, type: "EXPENSE", categoryId: "" }))).toEqual(["categoryId"]);
  });

  it("requires a different target account for transfers", () => {
    expect(errorsOf(transactionSchema.safeParse({ ...base, type: "TRANSFER", toAccountId: "a1" }))).toEqual(["toAccountId"]);
    expect(transactionSchema.safeParse({ ...base, type: "TRANSFER", toAccountId: "a2" }).success).toBe(true);
  });

  it("rejects zero amounts and impossible dates", () => {
    expect(errorsOf(transactionSchema.safeParse({ ...base, amount: "0", type: "EXPENSE", categoryId: "c" }))).toEqual(["amount"]);
    expect(errorsOf(transactionSchema.safeParse({ ...base, date: "2026-02-30", type: "EXPENSE", categoryId: "c" }))).toEqual(["date"]);
  });
});

describe("parseFilters", () => {
  it("never throws on bad URL input", () => {
    expect(parseFilters({ type: "HACK", page: "-3", from: "nope", q: "" })).toEqual({ page: 1 });
    expect(parseFilters({ type: "EXPENSE", page: "2", accountId: ["x", "y"] })).toEqual({ type: "EXPENSE", page: 2, accountId: "x" });
  });
});

describe("changePasswordSchema", () => {
  it("rejects reusing the current password", () => {
    const r = changePasswordSchema.safeParse({ currentPassword: "password123", newPassword: "password123", confirmPassword: "password123" });
    expect(errorsOf(r)).toEqual(["newPassword"]);
  });
});
