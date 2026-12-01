import { formatDateInTimezone } from "@/lib/userTimezone";

export function formatShortDate(iso) {
  return formatDateInTimezone(iso, { year: undefined });
}