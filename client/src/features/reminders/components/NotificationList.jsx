import { Link } from "react-router-dom";
import { formatRelative } from "../utils/reminderDates";

// Body of the bell panel. Render it inside your NotificationsPopover.
// Each type has a different icon and a text name for screen readers.
const TYPES = {
  reminder_due: { name: "Reminder", path: "M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13zM8.5 17.5h3" },
  interview_soon: { name: "Interview", path: "M3 5h14v12H3zM3 9h14M7 3v4m6-4v4" },
  deadline_near: { name: "Deadline", path: "M5 18V3h10l-2 4 2 4H5" },
  stale_job: { name: "Stale job", path: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 3v4l3 2" },
  offer_reply: { name: "Offer", path: "M3 5h14v10H3zM3 6l7 5 7-5" },
};

export default function NotificationList({ notifications, onMarkAllRead, onNavigate, now = new Date() }) {
  const hasUnread = notifications.some((n) => !n.readAt);

  return (
    <>
      {notifications.length === 0 ? (
        <p className="px-5 py-10 text-center text-muted">You are all caught up.</p>
      ) : (
        <ul className="max-h-[60dvh] overflow-y-auto">
          {notifications.map((n) => {
            const type = TYPES[n.type] ?? TYPES.reminder_due;
            return (
              <li key={n.id} className="grid grid-cols-[8px_32px_minmax(0,1fr)] gap-2.5 border-b border-rule px-4 py-3">
                <span className={`mt-3 size-2 rounded-full ${n.readAt ? "" : "bg-accent"}`}>
                  {!n.readAt && <span className="sr-only">Unread</span>}
                </span>
                <span className="grid size-8 place-items-center rounded-md border border-rule">
                  <svg role="img" aria-label={type.name} viewBox="0 0 20 20" className="size-[18px] fill-none stroke-current stroke-[1.6]">
                    <path d={type.path} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div>
                  <p className="text-sm font-semibold">{n.title}</p>
                  {n.body && <p className="text-[13px] text-muted">{n.body}</p>}
                  <time dateTime={n.createdAt} className="font-mono text-[11.5px] text-muted">
                    {formatRelative(n.createdAt, now)}
                  </time>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        {hasUnread && (
          <button type="button" className="btn border-rule" onClick={onMarkAllRead}>
            Mark all as read
          </button>
        )}
        <Link to="/reminders" onClick={onNavigate} className="link ml-auto inline-flex min-h-10 items-center px-1.5 text-sm">
          See all reminders
        </Link>
      </div>
    </>
  );
}
