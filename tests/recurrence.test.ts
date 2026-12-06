import { describe, expect, it } from "vitest";
import { dueDates, nextOccurrence } from "@/lib/recurrence";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const day = (x: Date) => x.toISOString().slice(0, 10);

describe("nextOccurrence", () => {
  it("keeps the 31st across short months (no drift)", () => {
    let x = d("2026-01-31");
    const seq: string[] = [];
    for (let i = 0; i < 4; i++) seq.push(day((x = nextOccurrence(x, "MONTHLY", 31))));
    expect(seq).toEqual(["2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31"]);
  });

  it("rolls over the year for monthly and weekly", () => {
    expect(day(nextOccurrence(d("2026-12-15"), "MONTHLY", 15))).toBe("2027-01-15");
    expect(day(nextOccurrence(d("2026-12-29"), "WEEKLY", 29))).toBe("2027-01-05");
  });

  it("handles Feb 29 for yearly rules", () => {
    expect(day(nextOccurrence(d("2028-02-29"), "YEARLY", 29))).toBe("2029-02-28");
    expect(day(nextOccurrence(d("2031-02-28"), "YEARLY", 29))).toBe("2032-02-29");
  });
});

describe("dueDates", () => {
  it("catches up every missed date and returns the next one", () => {
    const r = dueDates(d("2026-09-05"), d("2026-12-06"), "MONTHLY", 5, null);
    expect(r.dates.map(day)).toEqual(["2026-09-05", "2026-10-05", "2026-11-05", "2026-12-05"]);
    expect(day(r.next)).toBe("2027-01-05");
  });

  it("stops at the end date", () => {
    const r = dueDates(d("2026-09-05"), d("2026-12-06"), "MONTHLY", 5, d("2026-10-31"));
    expect(r.dates.map(day)).toEqual(["2026-09-05", "2026-10-05"]);
  });

  it("returns nothing when not due yet, and respects the cap", () => {
    expect(dueDates(d("2026-12-10"), d("2026-12-06"), "MONTHLY", 10, null).dates).toHaveLength(0);
    expect(dueDates(d("2020-01-01"), d("2026-12-06"), "WEEKLY", 1, null, 60).dates).toHaveLength(60);
  });
});
