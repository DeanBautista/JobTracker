import { useLocation } from "react-router-dom";

// Where the job was opened from. A direct URL has no state, so it falls back to List.
// Source pages preserve their URL so Back returns to the same view.
export default function useJobOrigin() {
  const { state } = useLocation();
  const from = state?.from;

  if (from === "board") return { label: "Board", to: "/board", section: "/board" };
  if (typeof from === "string" && from.startsWith("/board")) {
    return { label: "Board", to: from, section: "/board" };
  }
  if (typeof from === "string" && from.startsWith("/dashboard")) {
    return { label: "Dashboard", to: from, section: "/dashboard" };
  }
  if (typeof from === "string" && from.startsWith("/trash")) {
    return { label: "Archive & Trash", to: from, section: "/trash" };
  }
  if (typeof from === "string" && from.startsWith("/reminders")) {
    return { label: "Reminders", to: from, section: "/reminders" };
  }
  if (typeof from === "string" && from.startsWith("/jobs")) {
    return { label: "List", to: from, section: "/jobs" };
  }
  return { label: "List", to: "/jobs", section: "/jobs" };
}