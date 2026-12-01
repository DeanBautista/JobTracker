// Day grouping and presets use the timezone selected in Preferences.
import {
  addCalendarDays,
  calendarDaysBetween,
  dateTimeInTimezoneToUtc,
  formatDateInTimezone,
  formatTimeInTimezone,
  getUserTimezone,
  localDateInTimezone,
  startOfDayInTimezone,
} from "@/lib/userTimezone";

export function effectiveDue(r) {
  const due = new Date(r.dueAt);
  const snoozed = r.snoozedUntil ? new Date(r.snoozedUntil) : null;
  return snoozed && snoozed > due ? snoozed : due;
}

export function bucketOf(r, now, timezone = getUserTimezone()) {
  if (r.status === "done") return "completed";
  if (r.status === "dismissed") return null;
  const due = effectiveDue(r);
  const todayStart = startOfDayInTimezone(now, timezone);
  const tomorrowStart = dateTimeInTimezoneToUtc(addCalendarDays(localDateInTimezone(now, timezone), 1), "00:00", timezone);
  if (due < todayStart) return "overdue";
  return due < tomorrowStart ? "today" : "upcoming";
}

export function groupReminders(reminders, now, timezone = getUserTimezone()) {
  const groups = { today: [], upcoming: [], overdue: [], completed: [] };
  for (const r of reminders) groups[bucketOf(r, now, timezone)]?.push(r);
  for (const view of ["today", "upcoming", "overdue"]) {
    groups[view].sort((a, b) => effectiveDue(a) - effectiveDue(b));
  }
  groups.completed.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  return groups;
}

// The sidebar badge counts overdue reminders and reminders due on the user's current day.
export function countActive(reminders, now = new Date(), timezone = getUserTimezone()) {
  return reminders.filter((r) => ["today", "overdue"].includes(bucketOf(r, now, timezone))).length;
}

function atNineAfter(now, days) {
  const timezone = getUserTimezone();
  const date = addCalendarDays(localDateInTimezone(now, timezone), days);
  return dateTimeInTimezoneToUtc(date, "09:00", timezone);
}

export function snoozeDate(option, now = new Date()) {
  if (option === "1h") return new Date(now.getTime() + 60 * 60 * 1000);
  const days = { tomorrow_morning: 1, "3d": 3, next_week: 7 }[option];
  return atNineAfter(now, days);
}

export function formatDay(value) {
  return formatDateInTimezone(value, { weekday: "short", year: undefined });
}

export function formatDue(value, now) {
  const d = new Date(value);
  const timezone = getUserTimezone();
  const day = localDateInTimezone(d, timezone) === localDateInTimezone(now, timezone) ? "Today"
    : formatDateInTimezone(d, { weekday: "short", year: undefined }, timezone);
  return `${day}, ${formatTimeInTimezone(d, timezone, { hour: "2-digit", hourCycle: "h23" })}`;
}

export function formatRelative(value, now) {
  const minutes = Math.round((new Date(value) - now) / 60000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  if (Math.abs(minutes) < 60 * 24) return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(calendarDaysBetween(now, value), "day");
}
