import { Link } from "react-router-dom";
import { bucketOf, effectiveDue, formatDue } from "@/features/reminders/utils/reminderDates";
import SnoozeMenu from "@/features/reminders/components/SnoozeMenu";

export default function AttentionItem({ reminder, job, now, onDone, onSnooze }) {
  const bucket = bucketOf(reminder, now);
  const late = bucket === "overdue";
  const tag = late ? "Overdue" : bucket === "today" ? "Due today" : "Upcoming";
  const due = effectiveDue(reminder);

  return (
    <li
      className={`flex flex-col gap-1.5 rounded-md border bg-paper p-3.5 ${
        late ? "border-danger" : "border-rule"
      }`}
    >
      <span
        className={`self-start rounded-sm px-2 py-0.5 font-mono text-[10.5px] leading-normal font-medium tracking-[0.05em] uppercase ${
          late ? "bg-danger-soft text-danger" : "bg-tint text-muted"
        }`}
      >
        {tag}
      </span>
      <strong className="leading-[1.3] font-semibold">{reminder.title}</strong>
      {reminder.note && <small className="text-[13px] leading-[1.4] text-muted">{reminder.note}</small>}
      {job ? (
        <Link to={`/jobs/${job.id}`} className="link text-[13px]">
          {job.company} · {job.title}
        </Link>
      ) : (
        <small className="text-[13px] leading-[1.4] text-muted">General reminder</small>
      )}
      <small className={`text-[13px] leading-[1.4] ${late ? "text-danger" : "text-muted"}`}>
        {formatDue(due, now)}
      </small>

      <div className="mt-auto flex gap-2 pt-2">
        <button type="button" className="btn btn-sm" onClick={onDone}>
          Done
        </button>
        <SnoozeMenu id={reminder.id} onSnooze={onSnooze} />
      </div>
    </li>
  );
}
