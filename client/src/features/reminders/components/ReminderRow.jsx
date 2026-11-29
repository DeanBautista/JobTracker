import { Link, useLocation } from "react-router-dom";
import { ORIGIN_LABELS } from "../utils/constants";
import { effectiveDue, formatDay, formatDue } from "../utils/reminderDates";
import SnoozeMenu from "./SnoozeMenu";

const STAGGER_MS = 40;
const STAGGER_ROWS = 6;
const action = "btn border-rule bg-surface";

export default function ReminderRow({ reminder: r, job, index, view, now, onDone, onNotDone, onSnooze, onDismiss, onEdit, onDelete }) {
  const location = useLocation();
  const done = view === "completed";
  const due = effectiveDue(r);
  const animated = index < STAGGER_ROWS;
  const from = `${location.pathname}${location.search}`;

  return (
    <li
      // An animated row makes its own stacking layer, so lift the row whose snooze menu is open
      className={`grid grid-cols-[44px_minmax(0,1fr)] items-start gap-x-2 border-rule p-3 not-first:border-t has-[details[open]]:relative has-[details[open]]:z-10 sm:gap-x-3.5 sm:p-4 xl:grid-cols-[44px_minmax(0,1fr)_auto] ${animated ? "animate-rise" : ""}`}
      style={animated ? { animationDelay: `${index * STAGGER_MS}ms` } : undefined}
    >
      <button
        type="button"
        className="group grid size-11 cursor-pointer place-items-center rounded-full"
        aria-label={`${done ? "Mark not done" : "Done"}: ${r.title}`}
        onClick={done ? onNotDone : onDone}
      >
        <span className={`grid size-[26px] place-items-center rounded-full border-[1.6px] text-sm ${done ? "border-accent bg-accent text-on-ink" : "border-ink"}`}>
          <span aria-hidden="true" className={done ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}>
            ✓
          </span>
        </span>
      </button>

      <div className="min-w-0 break-words">
        <h2 className="pt-0.5 text-[15.5px] leading-snug font-semibold">{r.title}</h2>
        {r.note && <p className="mt-0.5 text-sm text-muted">{r.note}</p>}
        {job ? (
          <Link to={`/jobs/${job.id}`} state={{ from }} className="link inline-flex min-h-10 items-center text-sm">
            {job.company} - {job.title}
          </Link>
        ) : (
          <p className="flex min-h-10 items-center text-sm text-muted">General</p>
        )}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs text-muted">
          {done ? (
            <span>
              Done {formatDay(r.completedAt)} · was due {formatDue(r.dueAt, now)}
            </span>
          ) : (
            <time dateTime={due.toISOString()} className={view === "overdue" ? "font-medium text-danger" : ""}>
              {view === "overdue" && "Overdue · "}
              {formatDue(due, now)}
              {due > new Date(r.dueAt) && " (snoozed)"}
            </time>
          )}
          <span className="rounded bg-accent-soft px-2 py-0.5 font-medium text-ink">{ORIGIN_LABELS[r.origin]}</span>
        </p>
      </div>

      <div className="col-start-2 mt-2.5 flex flex-wrap gap-1.5 xl:col-start-3 xl:mt-0 xl:justify-end">
        {!done && (
          <>
            <SnoozeMenu id={r.id} onSnooze={onSnooze} />
            <button type="button" className={action} onClick={onEdit}>
              Edit
            </button>
            <button type="button" className={action} onClick={onDismiss}>
              Dismiss
            </button>
          </>
        )}
        <button type="button" className={`${action} text-danger`} onClick={onDelete}>
          Delete
        </button>
      </div>
    </li>
  );
}
