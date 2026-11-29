// All day maths uses the browser's time zone, the same as ReminderDialog.

export function effectiveDue(r) {
  const due = new Date(r.dueAt);
  const snoozed = r.snoozedUntil ? new Date(r.snoozedUntil) : null;
  return snoozed && snoozed > due ? snoozed : due;
}

export function bucketOf(r, now) {
  if (r.status === "done") return "completed";
  if (r.status === "dismissed") return null;
  const due = effectiveDue(r);
  if (due < now) return "overdue";
  return due.toDateString() === now.toDateString() ? "today" : "upcoming";
}

export function groupReminders(reminders, now) {
  const groups = { today: [], upcoming: [], overdue: [], completed: [] };
  for (const r of reminders) groups[bucketOf(r, now)]?.push(r);
  for (const view of ["today", "upcoming", "overdue"]) {
    groups[view].sort((a, b) => effectiveDue(a) - effectiveDue(b));
  }
  groups.completed.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
  return groups;
}

// Number for reminder badges: all active reminders, excluding completed and dismissed.
export function countActive(reminders, now = new Date()) {
  return reminders.filter((r) => ["today", "upcoming", "overdue"].includes(bucketOf(r, now))).length;
}

function atNineAfter(now, days) {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  d.setHours(9, 0, 0, 0);
  return d;
}

export function snoozeDate(option, now = new Date()) {
  if (option === "1h") return new Date(now.getTime() + 60 * 60 * 1000);
  const days = { tomorrow_morning: 1, "3d": 3, next_week: 7 }[option];
  return atNineAfter(now, days);
}

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

export function formatDay(value) {
  return dayFmt.format(new Date(value));
}

export function formatDue(value, now) {
  const d = new Date(value);
  const day = d.toDateString() === now.toDateString() ? "Today" : formatDay(d);
  return `${day}, ${timeFmt.format(d)}`;
}

export function formatRelative(value, now) {
  const minutes = Math.round((new Date(value) - now) / 60000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  if (Math.abs(minutes) < 60 * 24) return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(Math.round(minutes / 1440), "day");
}
