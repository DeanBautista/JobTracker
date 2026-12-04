const DAY_MS = 86_400_000;
export const RETENTION_DAYS = 30;

import { formatDateInTimezone } from "@/lib/userTimezone";

export const plural = (n) => `${n} job${n === 1 ? "" : "s"}`;

export const formatDate = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (value == null || value === "" || Number.isNaN(date.getTime())) return "—";
  return formatDateInTimezone(date, { month: "short", day: "numeric", year: "numeric" });
};

export function daysLeft(deletedAt) {
  const elapsed = Math.floor((Date.now() - new Date(deletedAt).getTime()) / DAY_MS);
  return Math.max(0, RETENTION_DAYS - elapsed);
}
