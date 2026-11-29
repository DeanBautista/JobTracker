export const VIEWS = [
  { id: "today", label: "Today", empty: "Nothing due today" },
  { id: "upcoming", label: "Upcoming", empty: "Nothing coming up" },
  { id: "overdue", label: "Overdue", empty: "You are all caught up" },
  { id: "completed", label: "Completed", empty: "Nothing completed yet" },
];

// reminders.origin
export const ORIGIN_LABELS = {
  manual: "Added by you",
  auto_followup: "Follow-up",
  auto_interview: "Interview",
  auto_deadline: "Deadline",
  auto_stale: "Stale job",
};

export const SNOOZE_OPTIONS = [
  { id: "1h", label: "In 1 hour" },
  { id: "tomorrow_morning", label: "Tomorrow morning" },
  { id: "3d", label: "In 3 days" },
  { id: "next_week", label: "Next week" },
];
