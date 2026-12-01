import {
  addCalendarDays,
  calendarDaysBetween,
  dateTimeInTimezoneToUtc,
  dateInputParts,
  formatDateInTimezone,
  formatTimeInTimezone,
  getUserTimezone,
  localDateInTimezone,
} from "@/lib/userTimezone";

// Date-only values ("2026-09-01") are formatted in UTC so they never shift a day.
// Date-times ("2026-10-16T14:00", no zone) are local wall-clock time.
const HAS_ZONE = /(Z|[+-]\d{2}:\d{2})$/;

export function formatDate(value) {
  if (!value) return "—";
  return formatDateInTimezone(value);
}

export function formatWeekdayDate(value, timezone) {
  return formatDateInTimezone(value, { weekday: "short" }, timezone);
}

export function formatTime(value, timezone) {
  return formatTimeInTimezone(value, timezone);
}

export function formatDateTime(value, timezone) {
  return `${formatWeekdayDate(value, timezone)} · ${formatTime(value, timezone)}`;
}

export function formatMoney(value) {
  return value === null || value === undefined || value === "" ? "—" : new Intl.NumberFormat("en-US").format(value);
}

export function daysSince(value, now = new Date()) {
  return Math.max(0, calendarDaysBetween(value, now));
}

export const formatDays = (n) => `${n} ${n === 1 ? "day" : "days"}`;

// Zoned timestamps are split in the user's timezone; unzoned values remain wall-clock inputs.
export function splitDateTime(value) {
  if (!value) return { date: "", time: "" };
  if (!HAS_ZONE.test(value)) return { date: value.slice(0, 10), time: value.slice(11, 16) };
  return dateInputParts(value);
}

/** Label and urgency for a reminder row: { label, badge } */
export function getDueInfo(reminder, now = new Date()) {
  const due = new Date(reminder.dueAt);
  const timezone = getUserTimezone();
  const today = localDateInTimezone(now, timezone);
  const tomorrow = addCalendarDays(today, 1);
  const todayStart = dateTimeInTimezoneToUtc(today, "00:00", timezone);
  const tomorrowStart = dateTimeInTimezoneToUtc(tomorrow, "00:00", timezone);
  let day = formatDate(reminder.dueAt);
  if (localDateInTimezone(due, timezone) === today) day = "Due today";
  else if (localDateInTimezone(due, timezone) === tomorrow) day = "Tomorrow";

  const label = reminder.hasTime ? `${day} · ${formatTime(reminder.dueAt)}` : day;
  if (due < todayStart) return { label, badge: "Overdue" };
  if (due < tomorrowStart) return { label, badge: "Due soon" };
  return { label, badge: null };
}
