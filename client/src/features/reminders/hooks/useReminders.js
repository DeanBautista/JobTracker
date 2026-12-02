import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import { getUserTimezone } from "@/lib/userTimezone";
import { groupReminders } from "../utils/reminderDates";
import { notifyRemindersChanged } from "../utils/remindersSync";

const EMPTY_LIST = [];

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
  const { user } = useAuth();
  const timezone = user?.timezone ?? getUserTimezone();
  const now = useNow();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["reminders", user?.id], [user?.id]);
  const { show } = useToast();
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get("/reminders");
      return data;
    },
    enabled: user?.id != null,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
  const reminders = query.data?.reminders ?? EMPTY_LIST;
  const jobs = query.data?.jobs ?? EMPTY_LIST;
  const status =
    query.data !== undefined
      ? query.isError
        ? "error"
        : "ready"
      : query.isFetching || query.isPending
        ? "loading"
        : "error";
  const groups = useMemo(() => groupReminders(reminders, now, timezone), [reminders, now, timezone]);

  const setReminders = useCallback(
    (update) => {
      const hasData = queryClient.getQueryData(queryKey) !== undefined;
      queryClient.setQueryData(queryKey, (current) => ({
        ...current,
        reminders:
          typeof update === "function"
            ? update(current?.reminders ?? [])
            : update,
        jobs: current?.jobs ?? [],
      }));
      if (!hasData) notifyRemindersChanged();
    },
    [queryClient, queryKey],
  );

  const run = async (request, apply, successMessage, toastOptions = { duration: 3000 }) => {
    try {
      const { data } = await request();
      apply(data);
      if (successMessage) show(successMessage, toastOptions);
      return true;
    } catch (error) {
      show(getApiError(error).message);
      return false;
    }
  };

  const replace = ({ reminder }) => {
    setReminders((list) => list.map((item) => (item.id === reminder.id ? reminder : item)));
  };

  const restore = async (reminder) => {
    try {
      let data;
      if (reminder.origin === "manual") {
        ({ data } = await api.post("/reminders", {
          title: reminder.title,
          dueAt: reminder.dueAt,
          note: reminder.note,
          applicationId: reminder.applicationId,
        }));
        if (reminder.status === "done") {
          ({ data } = await api.patch(`/reminders/${data.reminder.id}/status`, { status: "done" }));
        }
      } else {
        ({ data } = await api.patch(`/reminders/${reminder.id}/restore`, { status: reminder.status }));
      }
      setReminders((list) => [data.reminder, ...list.filter((item) => item.id !== data.reminder.id)]);
      show("Reminder restored.", { duration: 3000 });
      return true;
    } catch (error) {
      show(getApiError(error).message);
      return false;
    }
  };

  const remove = (id) => {
    const reminder = reminders.find((item) => item.id === String(id));
    if (!reminder) return Promise.resolve(false);
    return run(
      () => api.delete(`/reminders/${id}`),
      () => setReminders((list) => list.filter((item) => item.id !== reminder.id)),
      "Reminder deleted.",
      { duration: 10_000, action: { label: "Undo", onClick: () => restore(reminder) } },
    );
  };

  const retry = () => {
    void query.refetch();
  };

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
    remove,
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
