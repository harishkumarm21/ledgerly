// Pure date math for recurring rules (no DB) → easy to unit test
import type { Frequency } from "@/generated/prisma/enums";

function daysInMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

// Next occurrence after `date`. anchorDay keeps "the 31st" stable: Jan 31 → Feb 28 → Mar 31
export function nextOccurrence(date: Date, frequency: Frequency, anchorDay: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();

  if (frequency === "WEEKLY") return new Date(Date.UTC(y, m, date.getUTCDate() + 7));

  const step = frequency === "MONTHLY" ? 1 : 12;
  const ty = y + Math.floor((m + step) / 12);
  const tm = (m + step) % 12;
  return new Date(Date.UTC(ty, tm, Math.min(anchorDay, daysInMonth(ty, tm))));
}

// All due dates from `next` up to `today` (inclusive), capped so a long-paused rule can't explode
export function dueDates(next: Date, today: Date, frequency: Frequency, anchorDay: number, endDate: Date | null, cap = 60) {
  const dates: Date[] = [];
  let d = next;
  while (d <= today && (!endDate || d <= endDate) && dates.length < cap) {
    dates.push(d);
    d = nextOccurrence(d, frequency, anchorDay);
  }
  return { dates, next: d };
}
