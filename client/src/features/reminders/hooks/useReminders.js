import { useCallback, useEffect, useMemo, useState } from "react";
import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { groupReminders } from "../utils/reminderDates";
import { useRemindersVersion } from "../utils/remindersSync";

// Re-render each minute so rows move from Today to Overdue on their own
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function useReminders() {
  const now = useNow();
  const remindersVersion = useRemindersVersion();
  const { show } = useToast();
  const [status, setStatus] = useState("loading");
  const [reminders, setReminders] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [attempt, setAttempt] = useState(0);
  const groups = useMemo(() => groupReminders(reminders, now), [reminders, now]);

  useEffect(() => {
    let cancelled = false;
    api.get("/reminders")
      .then(({ data }) => {
        if (cancelled) return;
        setReminders(data.reminders);
        setJobs(data.jobs);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, remindersVersion]);

  const run = async (request, apply, successMessage) => {
    try {
      const { data } = await request();
      apply(data);
      if (successMessage) show(successMessage, { duration: 3000 });
      return true;
    } catch (error) {
      show(getApiError(error).message);
      return false;
    }
  };

  const replace = ({ reminder }) => {
    setReminders((list) => list.map((item) => (item.id === reminder.id ? reminder : item)));
  };

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((value) => value + 1);
  }, []);

  return {
    status,
    now,
    jobs,
    reminders,
    groups,
    retry,
    markDone: (id) =>
      run(
        () => api.patch(`/reminders/${id}/status`, { status: "done" }),
        replace,
        "Reminder completed.",
      ),
    markNotDone: (id) =>
      run(
        () => api.patch(`/reminders/${id}/status`, { status: "pending" }),
        replace,
        "Reminder reopened.",
      ),
    snooze: (id, until) =>
      run(
        () => api.patch(`/reminders/${id}/snooze`, { snoozedUntil: until.toISOString() }),
        replace,
        "Reminder snoozed.",
      ),
    dismiss: (id) =>
      run(
        () => api.patch(`/reminders/${id}/status`, { status: "dismissed" }),
        () => setReminders((list) => list.filter((reminder) => reminder.id !== id)),
        "Reminder dismissed.",
      ),
    remove: (id) =>
      run(
        () => api.delete(`/reminders/${id}`),
        () => setReminders((list) => list.filter((reminder) => reminder.id !== id)),
        "Reminder deleted.",
      ),
    save: (id, values) =>
      run(
        () => (id ? api.patch(`/reminders/${id}`, values) : api.post("/reminders", values)),
        id
          ? replace
          : ({ reminder }) => setReminders((list) => [...list, reminder]),
        id ? "Reminder updated." : "Reminder added.",
      ),
  };
}
