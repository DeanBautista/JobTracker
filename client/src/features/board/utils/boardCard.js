// Derived text for a job card. Everything is computed from dates so nothing goes stale.
import {
  calendarDaysBetween,
  formatDateInTimezone,
  formatTimeInTimezone,
  getUserTimezone,
} from "@/lib/userTimezone";
import { isClosedStage } from "./boardStages";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function stageAgeLabel(job, now = new Date()) {
  const stageEnteredAt = [job.stageEnteredAt, job.appliedAt, now]
    .find((value) => value != null && Number.isFinite(new Date(value).getTime()));
  const days = Math.max(0, calendarDaysBetween(stageEnteredAt, now));
  return `${plural(days, "day")} in stage`;
}

// tone: "neutral" | "urgent" | "positive"
export function getCardChips(job, now = new Date()) {
  const chips = [];

  if (job.interviewAt) {
    const d = calendarDaysBetween(now, job.interviewAt);
    const interviewTimezone = job.interviewTimezone || getUserTimezone();
    const userTimezone = getUserTimezone();
    const day = d === 0 ? "Today" : d === 1 ? "Tomorrow"
      : formatDateInTimezone(job.interviewAt, { month: "short", year: undefined }, userTimezone);
    const time = formatTimeInTimezone(job.interviewAt, userTimezone);
    chips.push({
      key: "interview",
      tone: "neutral",
      prefix: "Interview",
      label: `${day} · ${time} · ${userTimezone}${interviewTimezone === userTimezone ? "" : ` [${formatTimeInTimezone(job.interviewAt, interviewTimezone)} ${interviewTimezone}]`}`,
    });
  }

  if (job.reminder && !isClosedStage(job.stage)) {
    const { label, dueAt, origin, more = 0 } = job.reminder;
    let when = null;
    let tone = "neutral";

    if (dueAt) {
      const daysOverdue = calendarDaysBetween(dueAt, now); // positive = past due
      if (origin === "auto_interview" && daysOverdue >= 0) {
        when = "Today";
        tone = "warning";
      } else if (daysOverdue > 0) {
        when = `Overdue ${daysOverdue}d`;
        tone = "urgent";
      } else if (daysOverdue === 0) {
        when = origin === "auto_stale" ? "Today" : "Due today";
        tone = "warning";
      } else {
          const ahead = -daysOverdue;
          when = ahead === 1
            ? "Tomorrow"
            : ahead <= 6
              ? formatDateInTimezone(dueAt, { weekday: "short", day: undefined, month: undefined, year: undefined })
              : formatDateInTimezone(dueAt, { month: "short", year: undefined });
        }
    }

    let text = when ? `${when} · ${label}` : label;
    if (more > 0) text += ` +${more}`;
    chips.push({ key: "reminder", tone, label: text });
  }

  if (job.stage === "offer" && job.replyBy) {
    const d = calendarDaysBetween(now, job.replyBy);
    chips.push({
      key: "reply",
      tone: d <= 2 ? "urgent" : "positive",
      label: `Reply by ${formatDateInTimezone(job.replyBy, { month: "short", year: undefined })}`,
    });
  }

  if ((job.stage === "wishlist" || job.stage === "applied") && job.deadline) {
    const d = calendarDaysBetween(now, job.deadline);
    const date = formatDateInTimezone(job.deadline, { month: "short", year: undefined });
    if (d < 0) chips.push({ key: "deadline", tone: "urgent", label: `Deadline passed · ${date}` });
    else if (d <= 3) {
      const when = d === 0 ? "today" : `in ${plural(d, "day")}`;
      chips.push({ key: "deadline", tone: "urgent", label: `Deadline ${when} · ${date}` });
    } else chips.push({ key: "deadline", tone: "neutral", label: `Deadline · ${date}` });
  }

  return chips;
}
