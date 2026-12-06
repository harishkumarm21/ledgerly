import { z } from "zod";
import { Frequency } from "@/generated/prisma/enums";
import { transactionFields, typeRules } from "@/lib/validations/transaction";

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  WEEKLY: "Every week",
  MONTHLY: "Every month",
  YEARLY: "Every year",
};

export const recurringSchema = transactionFields
  .omit({ date: true })
  .extend({
    frequency: z.enum(Frequency, { error: "Choose how often" }),
    startDate: z.iso.date("Pick a valid start date"),
    endDate: z.preprocess((v) => (v === "" ? undefined : v), z.iso.date("Pick a valid end date").optional()),
  })
  .superRefine((data, ctx) => {
    typeRules(data, ctx);
    if (data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "End date must be after the start date" });
    }
  });
