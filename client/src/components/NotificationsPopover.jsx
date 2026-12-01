import { useRef } from "react";
import { Link } from "react-router-dom";
import { BellIcon } from "@/components/icons";
import { bucketOf, countActive, effectiveDue } from "@/features/reminders/utils/reminderDates";
import { ORIGIN_LABELS } from "@/features/reminders/utils/constants";

const VIEW_LABELS = {
  today: "Today",
  upcoming: "Upcoming",
  overdue: "Overdue",
};

export default function NotificationsPopover({ reminders = [], jobs = [], now = new Date(), status, reminderCount }) {
  const panelRef = useRef(null);
  const count = reminderCount ?? countActive(reminders, now);
  const notifications = reminders
    .map((reminder) => ({ reminder, view: bucketOf(reminder, now) }))
    .filter(({ view }) => view && view !== "completed")
    .sort((a, b) => {
      const priority = { overdue: 0, today: 1, upcoming: 2 };
      return priority[a.view] - priority[b.view] ||
        effectiveDue(a.reminder) - effectiveDue(b.reminder);
    });
  const hasMore = notifications.length > 0;

  return (
    <>
      <button
        type="button"
        popoverTarget="bell-panel"
        aria-label={`Reminders, ${count} due`}
        className="relative inline-grid size-10 cursor-pointer place-items-center rounded-md border border-rule bg-surface hover:border-ink"
      >
        <BellIcon />
        {count > 0 && (
          <b
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 min-w-[18px] rounded-full bg-danger px-[5px] py-px text-center font-mono text-[10.5px] leading-[1.4] font-medium text-on-ink"
          >
            {count}
          </b>
        )}
      </button>

      <div
        ref={panelRef}
        id="bell-panel"
        popover="auto"
        className="top-18 right-6 bottom-auto left-auto m-0 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-[10px] border border-ink bg-surface p-0 text-ink"
      >
        <div className="border-b border-rule px-4 py-3.5">
          <h2 className="font-serif text-[1.05rem] leading-none font-medium">Reminders</h2>
        </div>
        {status === "loading" ? (
          <p className="px-4 py-5 text-sm text-muted">Loading reminders...</p>
        ) : status === "error" ? (
          <p className="px-4 py-5 text-sm text-muted">Reminders could not be loaded.</p>
        ) : notifications.length === 0 ? (
          <p className="px-4 py-5 text-sm text-muted">No active reminders.</p>
        ) : (
          <ul>
            {notifications.slice(0, 5).map(({ reminder, view }) => {
              const job = jobs.find((item) => String(item.id) === String(reminder.applicationId));
              const details = [
                VIEW_LABELS[view],
                job ? `${job.company} · ${job.title}` : "General reminder",
                ORIGIN_LABELS[reminder.origin],
              ].filter(Boolean);
              return (
                <li key={reminder.id} className="border-b border-rule last:border-b-0">
                  <Link
                    to={`/reminders?view=${view}`}
                    onClick={() => panelRef.current?.hidePopover()}
                    className="block px-4 py-3 text-sm no-underline hover:bg-tint"
                  >
                    <span className="block font-medium">{reminder.title}</span>
                    <small className="mt-0.5 block text-[12.5px] text-muted">
                      {details.join(" · ")}
                    </small>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {hasMore && (
          <div className="border-t border-rule px-3 py-2.5">
            <Link
              to="/reminders"
              onClick={() => panelRef.current?.hidePopover()}
              className="link inline-flex min-h-10 w-full items-center justify-center text-sm"
            >
              More notifications
            </Link>
          </div>
        )}
      </div>
    </>
  );
}