import "server-only";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { parseDay, todayString } from "@/lib/dates";
import { dueDates } from "@/lib/recurrence";

// Create the transactions every due rule owes, up to today. Safe to run any number of times.
// userId given → only that user's rules ("Run now" button); otherwise all users (cron).
export async function processDueRules(userId?: string) {
  const today = parseDay(todayString());
  const rules = await prisma.recurringRule.findMany({
    where: { isActive: true, nextDate: { lte: today }, ...(userId && { userId }) },
    take: 500,
  });

  let created = 0;
  for (const rule of rules) {
    const { dates, next } = dueDates(rule.nextDate, today, rule.frequency, rule.anchorDay, rule.endDate);
    const finished = !!rule.endDate && next > rule.endDate;

    // Per rule: insert the transactions AND move nextDate forward, together
    const [result] = await prisma.$transaction([
      prisma.transaction.createMany({
        data: dates.map((date) => ({
          userId: rule.userId,
          type: rule.type,
          amount: rule.amount,
          date,
          accountId: rule.accountId,
          toAccountId: rule.toAccountId,
          categoryId: rule.categoryId,
          note: rule.note,
          recurringRuleId: rule.id,
        })),
        skipDuplicates: true, // @@unique([recurringRuleId, date]) → a second run inserts nothing
      }),
      prisma.recurringRule.update({
        where: { id: rule.id },
        data: { nextDate: next, lastRunAt: new Date(), ...(finished && { isActive: false }) },
      }),
    ]);
    created += result.count;
  }

  logger.info("recurring processed", { scope: userId ? "user" : "all", rules: rules.length, created });
  return { rules: rules.length, created };
}
