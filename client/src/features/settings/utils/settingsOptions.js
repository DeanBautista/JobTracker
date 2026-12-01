import { supportedTimezones } from "@/lib/userTimezone";

export const SECTIONS = [
  { key: "profile", label: "Profile" },
  { key: "preferences", label: "Preferences" },
  { key: "reminders", label: "Reminders" },
  { key: "password", label: "Password" },
  { key: "devices", label: "Devices" },
  { key: "account", label: "Account" },
];

export const THEMES = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export const TIMEZONES = [...new Set(["UTC", ...supportedTimezones()])]
  .sort((a, b) => a.localeCompare(b))
  .map((timezone) => ({ value: timezone, label: timezone }));

export const CURRENCIES = [
  { value: "EUR", label: "EUR (€)" },
  { value: "USD", label: "USD ($)" },
  { value: "PHP", label: "PHP (₱)" },
  { value: "GBP", label: "GBP (£)" },
];

export const LANDING_PAGES = [
  { value: "dashboard", label: "Dashboard" },
  { value: "board", label: "Board" },
  { value: "list", label: "List" },
];

export const NOTIFICATION_TYPES = [
  { key: "n_reminder", label: "Reminder due" },
  { key: "n_interview", label: "Interview soon" },
  { key: "n_deadline", label: "Deadline near" },
  { key: "n_stale", label: "Stale job" },
];
