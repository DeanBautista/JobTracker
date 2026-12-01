import { Link } from "react-router-dom";
import { INTERVIEW_MODE_LABELS, INTERVIEW_ROUND_LABELS } from "@/features/job-detail/utils/detailOptions";
import Card from "./shared/Card";
import { formatTimeInTimezone, getUserTimezone, localDateInTimezone } from "@/lib/userTimezone";

export default function UpcomingCard({ interviews, status, onRetry, className }) {
  return (
    <Card
      title="Upcoming interviews"
      aside={<span className="label">Next 7 days</span>}
      subtitle="Soonest first."
      className={className}
    >
      {status === "loading" && <p className="text-sm text-muted">Loading interviews…</p>}
      {status === "error" && (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-danger">Couldn't load upcoming interviews.</span>
          <button type="button" className="btn btn-sm" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
      {status === "success" && interviews.length === 0 && (
        <p className="text-sm text-muted">No interviews scheduled in the next 7 days.</p>
      )}
      {status === "success" && interviews.length > 0 && <ul>
        {interviews.map((item) => {
          const startsAt = new Date(item.startsAt);
          const timezone = item.timezone || getUserTimezone();
          const userTimezone = getUserTimezone();
          const isToday = localDateInTimezone(startsAt, userTimezone) === localDateInTimezone(new Date(), userTimezone);
          const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: userTimezone });
          const day = new Intl.DateTimeFormat(undefined, { day: "2-digit", timeZone: userTimezone });
          return (
          <li
            key={item.id}
            className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-4 border-t border-rule py-3.5 first:border-t-0 first:pt-1 sm:grid-cols-[56px_minmax(0,1fr)_auto]"
          >
            <div
              className={`rounded-md border py-1.5 text-center font-mono text-[10.5px] leading-none tracking-[0.05em] uppercase ${
                isToday
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-rule bg-paper text-muted"
              }`}
            >
              {weekday.format(startsAt)}
              <b className="mt-1 block font-serif text-[1.35rem] leading-none font-normal tracking-normal text-ink">
                {day.format(startsAt)}
              </b>
            </div>

            <div>
              <strong className="font-semibold">{item.company}</strong> · {INTERVIEW_ROUND_LABELS[item.type] ?? item.type}
              <small className="block text-[13px] text-muted">
                {formatTimeInTimezone(startsAt, userTimezone)} · {userTimezone}
                {timezone !== userTimezone && ` [${formatTimeInTimezone(startsAt, timezone)} ${timezone}]`}
                {" · "}{INTERVIEW_MODE_LABELS[item.mode] ?? item.mode}
              </small>
            </div>

            <Link
              to={`/jobs/${item.jobId}`}
              state={{ from: "/dashboard" }}
              className="btn btn-sm col-start-2 justify-self-start sm:col-auto"
            >
              Open job
            </Link>
          </li>
          );
        })}
      </ul>}
    </Card>
  );
}
