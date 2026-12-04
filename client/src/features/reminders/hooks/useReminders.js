import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import { getUserTimezone } from "@/lib/userTimezone";
import { groupReminders } from "../utils/reminderDates";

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
      if (!hasData && user?.id != null) {
        void queryClient.invalidateQueries({ queryKey: ["reminders", user.id] });
      }
    },
    [queryClient, queryKey, user],
  );

  const run = async (
    request,
    optimistic,
    apply,
    successMessage,
    toastOptions = { duration: 3000 },
  ) => {
    const rootKey = ["reminders", user?.id];
    let snapshots = [];
    try {
      await queryClient.cancelQueries({ queryKey: rootKey });
      snapshots = queryClient.getQueriesData({ queryKey: rootKey });
      optimistic?.();
      const { data } = await request();
      apply?.(data);
      if (successMessage) show(successMessage, toastOptions);
      return true;
    } catch (error) {
      for (const [key, value] of snapshots) queryClient.setQueryData(key, value);
      show(getApiError(error).message);
      return false;
    } finally {
      if (user?.id != null) await queryClient.invalidateQueries({ queryKey: rootKey });
    }
  };

  const replace = ({ reminder }) => {
    setReminders((list) => list.map((item) => (String(item.id) === String(reminder.id) ? reminder : item)));
  };

  const restore = async (reminder) => {
    return run(
      async () => {
        if (reminder.origin === "manual") {
          const created = await api.post("/reminders", {
          title: reminder.title,
          dueAt: reminder.dueAt,
          note: reminder.note,
          applicationId: reminder.applicationId,
          });
          if (reminder.status === "done") {
            return api.patch(`/reminders/${created.data.reminder.id}/status`, { status: "done" });
          }
          return created;
        }
        return api.patch(`/reminders/${reminder.id}/restore`, { status: reminder.status });
      },
      () => setReminders((list) => [reminder, ...list.filter((item) => String(item.id) !== String(reminder.id))]),
      ({ reminder: restored }) =>
        setReminders((list) => [restored, ...list.filter((item) => String(item.id) !== String(restored.id))]),
      "Reminder restored.",
    );
  };

  const remove = (id) => {
    const reminder = reminders.find((item) => String(item.id) === String(id));
    if (!reminder) return Promise.resolve(false);
    return run(
      () => api.delete(`/reminders/${id}`),
      () => setReminders((list) => list.filter((item) => String(item.id) !== String(reminder.id))),
      null,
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
        () => setReminders((list) => list.map((item) => String(item.id) === String(id) ? { ...item, status: "done" } : item)),
        replace,
        "Reminder completed.",
      ),
    markNotDone: (id) =>
      run(
        () => api.patch(`/reminders/${id}/status`, { status: "pending" }),
        () => setReminders((list) => list.map((item) => String(item.id) === String(id) ? { ...item, status: "pending" } : item)),
        replace,
        "Reminder reopened.",
      ),
    snooze: (id, until) =>
      run(
        () => api.patch(`/reminders/${id}/snooze`, { snoozedUntil: until.toISOString() }),
        () => setReminders((list) => list.map((item) =>
          String(item.id) === String(id) ? { ...item, snoozedUntil: until.toISOString() } : item,
        )),
        replace,
        "Reminder snoozed.",
      ),
    dismiss: (id) =>
      run(
        () => api.patch(`/reminders/${id}/status`, { status: "dismissed" }),
        () => setReminders((list) => list.filter((reminder) => String(reminder.id) !== String(id))),
        null,
        "Reminder dismissed.",
      ),
    remove,
    save: (id, values) =>
      (() => {
        const temporaryId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        return run(
          () => (id ? api.patch(`/reminders/${id}`, values) : api.post("/reminders", values)),
          id
            ? () => setReminders((list) => list.map((item) => String(item.id) === String(id) ? { ...item, ...values } : item))
            : () => setReminders((list) => [...list, { ...values, id: temporaryId, status: "pending", origin: "manual" }]),
          id
            ? replace
            : ({ reminder }) => setReminders((list) =>
                list.map((item) => String(item.id) === temporaryId ? reminder : item),
              ),
          id ? "Reminder updated." : "Reminder added.",
        );
      })(),
  };
}
