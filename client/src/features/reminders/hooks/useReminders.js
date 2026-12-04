import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import { getUserTimezone } from "@/lib/userTimezone";
import {
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
  updateReminderSummaryCaches,
} from "@/features/jobs/utils/optimisticJobCache";
import { groupReminders } from "../utils/reminderDates";

const EMPTY_LIST = [];
const REMINDER_ROOTS = ["jobs-list", "job-detail", "dashboard", "board", "reminders", "archive-trash"];
const sameId = (left, right) => String(left) === String(right);

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function updateReminderList(list, variables) {
  const { type, id, values, temporaryId, reminder } = variables;
  if (type === "add") {
    return [...list, { ...values, id: temporaryId, status: "pending", origin: "manual" }];
  }
  if (type === "replace-temp" || type === "replace") {
    const updated = {
      ...reminder,
      doneAt: reminder.doneAt ?? reminder.completedAt ?? null,
    };
    return list.map((item) =>
      sameId(item.id, type === "replace-temp" ? temporaryId : id)
        ? { ...item, ...updated }
        : item,
    );
  }
  if (type === "save") {
    return list.map((item) => sameId(item.id, id) ? { ...item, ...values } : item);
  }
  if (type === "done" || type === "not-done") {
    return list.map((item) => sameId(item.id, id)
      ? {
          ...item,
          status: type === "done" ? "done" : "pending",
          completedAt: type === "done" ? new Date().toISOString() : null,
          doneAt: type === "done" ? new Date().toISOString() : null,
        }
      : item);
  }
  if (type === "snooze") {
    return list.map((item) => sameId(item.id, id) ? { ...item, snoozedUntil: values.snoozedUntil } : item);
  }
  if (type === "dismiss" || type === "remove") {
    return list.filter((item) => !sameId(item.id, id));
  }
  if (type === "restore") {
    return [reminder, ...list.filter((item) => !sameId(item.id, reminder.id))];
  }
  return list;
}

export function useReminders() {
  const { user } = useAuth();
  const userId = user?.id;
  const timezone = user?.timezone ?? getUserTimezone();
  const now = useNow();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["reminders", userId], [userId]);
  const { show } = useToast();
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get("/reminders");
      return data;
    },
    enabled: userId != null,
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

  const applyReminderToJobDetail = useCallback((reminder, updater) => {
    const applicationId = reminder?.applicationId;
    if (applicationId == null) return;
    queryClient.setQueryData(["job-detail", userId, String(applicationId)], (detail) => {
      if (!detail) return detail;
      const current = detail.reminders ?? [];
      const next = updater(current).map((item) => ({
        ...item,
        doneAt: item.doneAt ?? item.completedAt ?? null,
      }));
      return { ...detail, reminders: next, remindersCount: next.length };
    });
  }, [queryClient, userId]);

  const mutation = useMutation({
    mutationFn: async ({ type, id, values, reminder }) => {
      if (type === "add") return (await api.post("/reminders", values)).data;
      if (type === "save") return (await api.patch(`/reminders/${id}`, values)).data;
      if (type === "done" || type === "not-done") {
        return (await api.patch(`/reminders/${id}/status`, { status: type === "done" ? "done" : "pending" })).data;
      }
      if (type === "snooze") return (await api.patch(`/reminders/${id}/snooze`, values)).data;
      if (type === "dismiss") return (await api.patch(`/reminders/${id}/status`, { status: "dismissed" })).data;
      if (type === "remove") return (await api.delete(`/reminders/${id}`)).data;
      if (type === "restore") {
        if (reminder.origin === "manual") {
          const created = await api.post("/reminders", {
            title: reminder.title,
            dueAt: reminder.dueAt,
            note: reminder.note,
            applicationId: reminder.applicationId,
          });
          if (reminder.status === "done") {
            return (await api.patch(`/reminders/${created.data.reminder.id}/status`, { status: "done" })).data;
          }
          return created.data;
        }
        return (await api.patch(`/reminders/${reminder.id}/restore`, { status: reminder.status })).data;
      }
      throw new Error(`Unsupported reminder mutation: ${type}`);
    },
    onMutate: async (variables) => {
      const roots = REMINDER_ROOTS.map((root) => [root, userId]);
      const context = await beginJobCacheMutation(queryClient, userId, roots);
      const previous = queryClient.getQueryData(queryKey)?.reminders ?? reminders;
      const target = variables.reminder ?? previous.find((item) => sameId(item.id, variables.id));
      const affected = target ?? (
        variables.type === "add" && variables.values.applicationId != null
          ? { applicationId: variables.values.applicationId }
          : null
      );
      const next = updateReminderList(previous, variables);
      queryClient.setQueryData(queryKey, (current) => ({ ...current, reminders: next, jobs: current?.jobs ?? [] }));

      const newApplicationId = variables.values?.applicationId;
      const affectedJobIds = new Set([
        affected?.applicationId,
        variables.type === "save" ? newApplicationId : null,
      ].filter((id) => id != null).map(String));
      for (const applicationId of affectedJobIds) {
        const isMovedToJob = variables.type === "save" &&
          String(applicationId) === String(newApplicationId) &&
          String(applicationId) !== String(target?.applicationId);
        applyReminderToJobDetail({ applicationId }, (current) => {
          if (isMovedToJob) {
            return updateReminderList(current, {
              type: "restore",
              reminder: { ...target, ...variables.values, applicationId: Number(applicationId) },
            });
          }
          if (variables.type === "save" && String(applicationId) !== String(target?.applicationId)) return current;
          if (variables.type === "save" && String(applicationId) === String(target?.applicationId) &&
              String(newApplicationId) !== String(target?.applicationId)) {
            return current.filter((item) => !sameId(item.id, variables.id));
          }
          return updateReminderList(current, variables);
        });
        updateReminderSummaryCaches(queryClient, userId, applicationId, next);
      }

      const message = variables.successMessage;
      if (message) {
        const toastOptions = variables.type === "remove"
          ? {
              duration: 10_000,
              action: {
                label: "Undo",
                onClick: () => mutation.mutate({ type: "restore", reminder: target, successMessage: "Reminder restored." }),
              },
            }
          : { duration: 3000 };
        show(message, toastOptions);
      }
      variables.onOptimistic?.();
      return { ...context, previous, target };
    },
    onSuccess: (data, variables, context) => {
      const serverReminder = data?.reminder;
      let next = queryClient.getQueryData(queryKey)?.reminders ?? [];
      if (serverReminder) {
        const replacement = variables.type === "add" ? "replace-temp" : "replace";
        next = updateReminderList(next, {
          type: replacement,
          id: variables.id ?? context?.target?.id,
          temporaryId: variables.temporaryId,
          reminder: serverReminder,
        });
        queryClient.setQueryData(queryKey, (current) => ({ ...current, reminders: next }));
        const target = context?.target ?? serverReminder;
        applyReminderToJobDetail(target, (current) => updateReminderList(current, {
          type: replacement,
          id: variables.id ?? context?.target?.id,
          temporaryId: variables.temporaryId,
          reminder: serverReminder,
        }));
      }
      const target = context?.target;
      if (variables.type === "save" && target?.applicationId != null &&
          String(target.applicationId) !== String(serverReminder?.applicationId)) {
        applyReminderToJobDetail(target, (current) => current.filter((item) => !sameId(item.id, variables.id)));
        if (serverReminder?.applicationId != null) {
          applyReminderToJobDetail(serverReminder, (current) =>
            updateReminderList(current, { type: "restore", reminder: serverReminder }),
          );
        }
      } else if (serverReminder?.applicationId != null) {
        applyReminderToJobDetail(serverReminder, (current) =>
          updateReminderList(current, {
            type: "replace",
            id: variables.id ?? context?.target?.id,
            reminder: serverReminder,
          }),
        );
      }
      const affectedJobIds = new Set([
        target?.applicationId,
        serverReminder?.applicationId,
      ].filter((id) => id != null).map(String));
      for (const applicationId of affectedJobIds) {
        updateReminderSummaryCaches(queryClient, userId, applicationId, next);
      }
    },
    onError: (error, variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      variables.onError?.();
      show(getApiError(error).message);
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, userId, REMINDER_ROOTS);
    },
  });

  const run = (type, id, values, successMessage, options = {}) => {
    const temporaryId = type === "add" ? `temp-${Date.now()}-${Math.random().toString(36).slice(2)}` : undefined;
    mutation.mutate({ type, id, values, successMessage, temporaryId, ...options });
    return true;
  };

  const retry = useCallback(() => {
    void query.refetch();
  }, [query]);

  return {
    status,
    now,
    jobs,
    reminders,
    groups,
    retry,
    markDone: (id) => run("done", id, undefined, "Reminder completed."),
    markNotDone: (id) => run("not-done", id, undefined, "Reminder reopened."),
    snooze: (id, until) => run("snooze", id, { snoozedUntil: until.toISOString() }, "Reminder snoozed."),
    dismiss: (id) => run("dismiss", id, undefined, "Reminder dismissed."),
    remove: (id) => {
      const reminder = reminders.find((item) => sameId(item.id, id));
      if (!reminder) return false;
      return run("remove", id, undefined, "Reminder deleted.", { reminder });
    },
    save: (id, values, callbacks) => {
      const temporaryId = !id ? `temp-${Date.now()}-${Math.random().toString(36).slice(2)}` : undefined;
      mutation.mutate({
        type: id ? "save" : "add",
        id,
        values,
        temporaryId,
        successMessage: id ? "Reminder updated." : "Reminder added.",
        onOptimistic: callbacks?.onOptimistic,
        onError: callbacks?.onError,
      });
    },
  };
}
