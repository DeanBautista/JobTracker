import { useState } from "react";
import Sidebar from "./SideBar";
import Topbar from "./TopBar";

export default function AppNavigation({ reminders, jobs, now, status, reminderCount, children }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Sidebar open={open} onClose={() => setOpen(false)} reminderCount={reminderCount} />
      <div className="flex min-w-0 flex-col">
        <Topbar
          menuOpen={open}
          onMenuClick={() => setOpen((isOpen) => !isOpen)}
          reminders={reminders}
          jobs={jobs}
          now={now}
          status={status}
          reminderCount={reminderCount}
        />
        {children}
      </div>
    </>
  );
}
