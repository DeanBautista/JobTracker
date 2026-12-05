import { getCardChips } from "@/features/board/utils/boardCard";
import { getInterviewUrgency } from "@/lib/interviewUrgency";

// Picks the single most important reminder-ish chip for a list row
// and counts how many others are hidden behind it.
export function getListReminder(job, now = new Date()) {
  // Drop the "+N" that getCardChips bakes into the label; the row shows its own.
  const source = { ...job, reminder: job.reminder ? { ...job.reminder, more: 0 } : null };
  const chips = getCardChips(source, now).filter(
    (chip) => chip.key === "interview" || chip.key === "reminder",
  );
  if (chips.length === 0) return null;

  const interview = chips.find((chip) => chip.key === "interview");
  const reminder = chips.find((chip) => chip.key === "reminder");
  const urgency = getInterviewUrgency(job.interviewAt, now);
  const interviewSoon = urgency === "urgent" || urgency === "warning";

  // Priority: overdue reminder > interview within 24h > next reminder > interview.
  let shown;
  if (reminder?.tone === "urgent") shown = reminder;
  else if (interview && interviewSoon) shown = interview;
  else shown = reminder ?? interview;

  const tone = shown.key === "interview" ? urgency ?? shown.tone : shown.tone;

  // Hidden = the other chip, plus the extra reminders the server counted behind the shown one.
  const extraReminders = reminder ? job.reminder?.more ?? 0 : 0;
  const more = chips.length - 1 + extraReminders;

  return { chip: { ...shown, tone }, more };
}