// Transaction dates are calendar days (@db.Date), stored as UTC midnight.

// "2026-12-06" → Date at 2026-12-06T00:00:00Z
export function parseDay(day: string) {
  return new Date(`${day}T00:00:00Z`);
}

// Date → "2026-12-06" (for <input type="date">)
export function toDayString(date: Date) {
  return date.toISOString().slice(0, 10);
}

// Date → "6 Dec 2026"
export function formatDay(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

// "Today" in the app's time zone (server may run in UTC; users are in India)
export const APP_TIMEZONE = "Asia/Kolkata";
export function todayString() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE }).format(new Date()); // en-CA → YYYY-MM-DD
}
