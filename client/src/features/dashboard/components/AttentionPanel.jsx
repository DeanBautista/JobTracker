import { Link } from "react-router-dom";
import AttentionItem from "./AttentionItem";

export default function AttentionPanel({ items, jobs, now, status, onRetry, onDone, onSnooze }) {
  return (
    <section className="card mb-5 has-[details[open]]:relative has-[details[open]]:z-10" aria-labelledby="attn-title">
      <div className="mb-4 flex items-baseline justify-between">
        <h2
          id="attn-title"
          className="font-serif text-[1.2rem] leading-[1.2] font-medium tracking-[-0.01em]"
        >
          Needs attention
        </h2>
        <Link to="/reminders" className="link text-[13.5px] text-muted">
          View all reminders
        </Link>
      </div>

      {status === "loading" && <p className="text-sm text-muted">Loading reminders…</p>}
      {status === "error" && (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-danger">Couldn't load reminders.</span>
          <button type="button" className="btn btn-sm" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
      {status === "ready" && items.length === 0 && (
        <p className="text-sm text-muted">You’re all caught up.</p>
      )}
      {status === "ready" && items.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((reminder) => (
            <AttentionItem
              key={reminder.id}
              reminder={reminder}
              job={jobs.find((item) => item.id === reminder.applicationId)}
              now={now}
              onDone={() => onDone(reminder.id)}
              onSnooze={(until) => onSnooze(reminder.id, until)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
