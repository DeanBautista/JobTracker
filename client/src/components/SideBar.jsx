import { Link, NavLink, useMatch } from "react-router-dom";
import { useAuth } from "../features/auth/context/useAuth";
import logo from "@/assets/logo.png";
import { confirmLeave } from "@/lib/leaveGuard";
import useJobOrigin from "@/features/job-detail/hooks/useJobOrigin";
import {
  ArchiveIcon,
  BellIcon,
  BoardIcon,
  DashboardIcon,
  ListIcon,
  SettingsIcon,
} from "./icons";

const LINKS = [
  { to: "/dashboard", label: "Dashboard", Icon: DashboardIcon },
  { to: "/board", label: "Board", Icon: BoardIcon },
  { to: "/jobs", label: "List", Icon: ListIcon },
  { to: "/reminders", label: "Reminders", Icon: BellIcon },
  { to: "/trash", label: "Archive & Trash", Icon: ArchiveIcon },
  { to: "/settings", label: "Settings", Icon: SettingsIcon },
];

const linkBase =
  "relative flex min-h-10 items-center justify-between gap-2.5 rounded-md px-2.5 font-medium no-underline";
const linkActive =
  "bg-tint text-ink before:absolute before:inset-y-2 before:-left-3.5 before:w-[3px] before:rounded-r-[3px] before:bg-accent";
const linkIdle = "text-muted hover:bg-tint hover:text-ink";

export default function Sidebar({ open, onClose, reminderCount }) {
  const { user, logout } = useAuth();
  const isJobDetail = Boolean(useMatch("/jobs/:id"));
  const origin = useJobOrigin();

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-55 cursor-default bg-black/45 shell:hidden"
        />
      )}

      <aside
        id="main-navigation"
        aria-label="Main"
        className={`fixed top-0 bottom-0 left-0 z-60 flex w-[min(290px,84vw)] flex-col overflow-y-auto border-r border-rule bg-surface px-3.5 pt-5 pb-4 transition-transform duration-[120ms] ease-out will-change-transform motion-reduce:transition-none shell:sticky shell:bottom-auto shell:h-screen shell:w-auto shell:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-[102%]"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3 inline-flex min-h-[34px] cursor-pointer items-center rounded-md border border-rule px-2.5 text-[13px] shell:hidden"
        >
          Close
        </button>

        <Link
          to="/dashboard"
          aria-label="Job Tracker home"
          className="mb-[26px] flex items-center gap-2.5 px-2 font-serif text-[19px] leading-none font-medium tracking-[-0.01em] no-underline"
        >
          <img src={logo} alt="" className="size-8" />
          Job Tracker
        </Link>

        <nav aria-label="Pages" className="grid gap-0.5">
          {LINKS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/jobs"}
              onClick={onClose}
              className={({ isActive }) => {
                const active = isJobDetail ? origin.section === to : isActive;
                return `${linkBase} ${active ? linkActive : linkIdle}`;
              }}
            >
              <span className="flex items-center gap-3">
                <Icon className="size-[18px] shrink-0" />
                {label}
              </span>
              {to === "/reminders" && reminderCount > 0 && (
                <span
                  aria-label={`${reminderCount} due`}
                  className="min-w-[22px] rounded-full bg-ink px-[7px] py-0.5 text-center font-mono text-[11px] leading-[1.4] font-medium text-on-ink"
                >
                  {reminderCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex items-center gap-2.5 border-t border-rule px-2 pt-4">
          <div
            aria-hidden="true"
            className="grid size-[34px] flex-none place-items-center rounded-full bg-accent-soft font-serif text-sm font-medium text-accent"
          >
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div>
            <strong className="block text-sm leading-[1.3] font-medium">{user?.name}</strong>
            <button
              type="button"
              onClick={() => confirmLeave(logout)}
              className="cursor-pointer text-[13px] text-muted underline underline-offset-3 hover:text-ink"
            >
              Log out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
