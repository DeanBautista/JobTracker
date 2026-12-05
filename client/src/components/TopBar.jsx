import { useAddJob } from "@/features/jobs";
import NotificationsPopover from "./NotificationsPopover";

export default function Topbar({
  menuOpen,
  onMenuClick,
  reminders,
  jobs,
  now,
  status,
  reminderCount,
}) {
  const { openAddJob } = useAddJob();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-rule bg-paper/95 px-4 backdrop-blur-sm shell:px-7">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
        aria-controls="main-navigation"
        className="group inline-grid size-10 cursor-pointer place-items-center rounded-md border border-rule bg-surface shell:hidden"
      >
        <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
        <span aria-hidden="true" className="grid gap-[5px]">
          <span
            className={`h-0.5 w-[18px] rounded-full bg-current transition-transform duration-[120ms] ease-out motion-reduce:transition-none ${
              menuOpen ? "translate-y-[7px] rotate-45" : ""
            }`}
          />
          <span
            className={`h-0.5 w-[18px] rounded-full bg-current transition-opacity duration-[120ms] ease-out motion-reduce:transition-none ${
              menuOpen ? "opacity-0" : ""
            }`}
          />
          <span
            className={`h-0.5 w-[18px] rounded-full bg-current transition-transform duration-[120ms] ease-out motion-reduce:transition-none ${
              menuOpen ? "-translate-y-[7px] -rotate-45" : ""
            }`}
          />
        </span>
      </button>

      <div className="flex-1" />

      <button
        type="button"
        onClick={openAddJob}
        aria-label="Add job"
        aria-haspopup="dialog"
        className="btn btn-primary"
      >
        <span aria-hidden="true">+</span>
        <span className="hidden sm:inline">Add job</span>
      </button>

      <NotificationsPopover
        reminders={reminders}
        jobs={jobs}
        now={now}
        status={status}
        reminderCount={reminderCount}
      />
    </header>
  );
}
