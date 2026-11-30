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

export const TIMEZONES = [
  { value: "UTC", label: "UTC" },
  { value: "Europe/Lisbon", label: "Europe/Lisbon (GMT+0)" },
  { value: "Asia/Manila", label: "Asia/Manila (GMT+8)" },
  { value: "America/New_York", label: "America/New_York (GMT-5)" },
  { value: "Europe/Berlin", label: "Europe/Berlin (GMT+1)" },
];

export const CURRENCIES = [
  { value: "EUR", label: "EUR (€)" },
  { value: "USD", label: "USD ($)" },
  { value: "PHP", label: "PHP (₱)" },
  { value: "GBP", label: "GBP (£)" },
];

export const DATE_FORMATS = [
  { value: "DD/MM/YYYY", label: "Day first", example: "27/11/2026" },
  { value: "MM/DD/YYYY", label: "Month first", example: "11/27/2026" },
  { value: "YYYY-MM-DD", label: "Year first", example: "2026-11-27" },
];

export const WEEK_STARTS = [
  { value: "mon", label: "Monday" },
  { value: "sun", label: "Sunday" },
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
