import { Link } from "react-router-dom";
import { VIEWS } from "../utils/constants";

export default function ReminderTabs({ view, groups, showCounts }) {
  return (
    <nav aria-label="Reminder views" className="grid grid-cols-4 border-b border-rule sm:flex sm:gap-1">
      {VIEWS.map(({ id, label }) => {
        const active = id === view;
        const danger = id === "overdue";
        return (
          <Link
            key={id}
            to={`?view=${id}`}
            aria-current={active ? "page" : undefined}
            className={[
              "-mb-px flex min-h-[58px] flex-col items-center justify-center gap-1 border-b-2 text-[13px] font-medium sm:min-h-11 sm:flex-row sm:gap-2 sm:px-3.5 sm:text-sm",
              danger ? "text-danger" : active ? "text-ink" : "text-muted hover:text-ink",
              active ? (danger ? "border-danger" : "border-ink") : "border-transparent",
            ].join(" ")}
          >
            {label}
            {showCounts && (
              <span className={`min-w-6 rounded-full px-1.5 text-center font-mono text-[11px] ${danger ? "bg-danger-soft" : "bg-tint text-ink"}`}>
                {groups[id].length}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
