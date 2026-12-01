const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
let userTimezone = browserTimezone;

const pad = (value) => String(value).padStart(2, "0");
const isDateOnlyValue = (value) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:T00:00(?::00(?:\.0{1,3})?)?)?$/.test(value);

export function setUserTimezone(timezone) {
  if (typeof timezone !== "string" || !timezone.trim()) {
    userTimezone = browserTimezone;
    return;
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    userTimezone = timezone;
  } catch {
    userTimezone = browserTimezone;
  }
}

export function getUserTimezone() {
  return userTimezone;
}

export function datePartsInTimezone(value, timezone = userTimezone) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map(({ type, value: part }) => [type, part]));
}

export function localDateInTimezone(value, timezone = userTimezone) {
  if (isDateOnlyValue(value)) return value.slice(0, 10);
  const { year, month, day } = datePartsInTimezone(value, timezone);
  return `${year}-${month}-${day}`;
}

export function dateTimePartsInTimezone(value, timezone = userTimezone) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map(({ type, value: part }) => [type, part]));
}

export function addCalendarDays(date, days) {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`;
}

export function dateTimeInTimezoneToUtc(date, time, timezone = userTimezone) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const representedAsUtc = (parts) => Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
  );
  const offsets = new Set(
    [-36, 0, 36].map((hours) => {
      const sample = target + hours * 3_600_000;
      return representedAsUtc(dateTimePartsInTimezone(new Date(sample), timezone)) - sample;
    }),
  );
  const candidates = [...offsets].map((offset) => target - offset);
  const exact = candidates.filter((candidate) =>
    representedAsUtc(dateTimePartsInTimezone(new Date(candidate), timezone)) === target,
  );
  if (exact.length) return new Date(Math.min(...exact));

  const after = candidates
    .map((candidate) => ({
      candidate,
      difference: representedAsUtc(dateTimePartsInTimezone(new Date(candidate), timezone)) - target,
    }))
    .filter(({ difference }) => difference > 0)
    .sort((a, b) => a.difference - b.difference || a.candidate - b.candidate);
  if (after.length) return new Date(after[0].candidate);
  return new Date(Math.max(...candidates));
}

export function startOfDayInTimezone(value = new Date(), timezone = userTimezone) {
  const date = localDateInTimezone(value, timezone);
  return dateTimeInTimezoneToUtc(date, "00:00", timezone);
}

export function calendarDaysBetween(start, end = new Date(), timezone = userTimezone) {
  const startDate = localDateInTimezone(start, timezone);
  const endDate = localDateInTimezone(end, timezone);
  const toUtcDay = (date) => {
    const [year, month, day] = date.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtcDay(endDate) - toUtcDay(startDate)) / 86_400_000);
}

export function formatDateInTimezone(value, options, timezone = userTimezone) {
  const isDateOnly = isDateOnlyValue(value);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...options,
    timeZone: isDateOnly ? "UTC" : timezone,
  }).format(new Date(isDateOnly ? `${value.slice(0, 10)}T00:00:00Z` : value));
}

export function formatTimeInTimezone(value, timezone = userTimezone, options = {}) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    ...options,
    timeZone: timezone,
  }).format(new Date(value));
}

export function dateInputParts(value, timezone = userTimezone) {
  if (!value) return { date: "", time: "" };
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return { date: value.slice(0, 10), time: value.slice(11, 16) };
  }
  const parts = dateTimePartsInTimezone(value, timezone);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function supportedTimezones() {
  if (typeof Intl.supportedValuesOf === "function") return Intl.supportedValuesOf("timeZone");
  return [
    "UTC",
    "America/Los_Angeles",
    "America/New_York",
    "Europe/Berlin",
    "Europe/Lisbon",
    "Asia/Manila",
    "Asia/Tokyo",
    "Australia/Sydney",
  ];
}
