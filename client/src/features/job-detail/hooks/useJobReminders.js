import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import {
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
  updateReminderSummaryCaches,
} from "@/features/jobs/utils/optimisticJobCache";

const sameId = (left, right) => String(left) === String(right);

function updateReminderList(items, variables) {
  const { type, id, data, temporaryId, reminder } = variables;
  if (type === "add") {
    return [{ ...data, id: temporaryId, applicationId: Number(data.applicationId), status: "pending", doneAt: null, origin: "manual" }, ...items];
  }
  if (type === "replace-temp" || type === "replace") {
    return items.map((item) =>
      sameId(item.id, type === "replace-temp" ? temporaryId : id)
        ? { ...item, ...reminder, applicationId: reminder.applicationId ?? item.applicationId }
        : item,
    );
  }
  if (type === "edit") {
    return items.map((item) => sameId(item.id, id) ? { ...item, ...data } : item);
  }
  if (type === "complete" || type === "reopen") {
    return items.map((item) => sameId(item.id, id)
      ? { ...item, status: type === "complete" ? "done" : "pending", doneAt: type === "complete" ? new Date().toISOString() : null }
      : item);
  }
  if (type === "snooze") {
    return items.map((item) => sameId(item.id, id) ? { ...item, snoozedUntil: data.snoozedUntil } : item);
  }
  if (type === "dismiss" || type === "remove") {
    return items.filter((item) => !sameId(item.id, id));
  }
  return items;
}

export default function useJobReminders(jobId, active, onCountChange) {
  const { show } = useToast();
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const jobKey = useMemo(() => ["job-reminders", userId, String(jobId)], [userId, jobId]);
  const [status, setStatus] = useState("loading");
  const [items, setItems] = useState([]);
  const [attempt, setAttempt] = useState(0);
  const itemsRef = useRef([]);
  const loaded = useRef(false);
  const countRef = useRef(onCountChange);

  useEffect(() => {
    countRef.current = onCountChange;
  });

  const commit = useCallback((next) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    if (!loaded.current) setStatus("loading");
    api.get(`/jobs/${jobId}/reminders`).then(({ data }) => {
      if (cancelled) return;
      commit(data.reminders);
      queryClient.setQueryData(jobKey, data.reminders);
      countRef.current?.("reminders", data.reminders.length);
      loaded.current = true;
      setStatus("success");
    }).catch(() => {
      if (!cancelled && !loaded.current) setStatus("error");
    });
    return () => {
      cancelled = true;
    };
  }, [jobId, active, attempt, commit, jobKey, queryClient]);

  const mutation = useMutation({
    mutationFn: async ({ type, id, data }) => {
      const base = `/jobs/${jobId}/reminders`;
      let response;
      if (type === "add") response = await api.post(base, data);
      else if (type === "edit") response = await api.patch(`${base}/${id}`, data);
      else if (type === "complete" || type === "reopen") {
        response = await api.patch(`${base}/${id}/status`, { status: type === "complete" ? "done" : "pending" });
      } else if (type === "snooze") response = await api.patch(`${base}/${id}/snooze`, data);
      else response = await api.delete(`${base}/${id}`);
      return response.data;
    },
    onMutate: async (variables) => {
      const roots = [
        jobKey,
        ["job-detail", userId, String(jobId)],
        ["reminders", userId],
        ["jobs-list", userId],
        ["board", userId],
        ["dashboard", userId],
        ["archive-trash", userId],
      ];
      const context = await beginJobCacheMutation(queryClient, userId, roots);
      const previous = queryClient.getQueryData(jobKey) ?? itemsRef.current;
      const next = updateReminderList(previous, variables);
      queryClient.setQueryData(jobKey, next);
      commit(next);
      countRef.current?.("reminders", next.length);

      queryClient.setQueryData(["job-detail", userId, String(jobId)], (detail) => detail && ({
        ...detail,
        reminders: next,
        remindersCount: next.length,
      }));
      queryClient.setQueriesData({ queryKey: ["reminders", userId] }, (current) => current && ({
        ...current,
        reminders: updateReminderList(current.reminders ?? [], variables),
      }));
      const reminderData = queryClient.getQueryData(["reminders", userId]);
      if (reminderData?.reminders) {
        updateReminderSummaryCaches(queryClient, userId, jobId, reminderData.reminders);
      }

      show(variables.message, { duration: 3000 });
      variables.onOptimistic?.();
      return { ...context, previous };
    },
    onSuccess: (data, variables) => {
      const current = queryClient.getQueryData(jobKey) ?? itemsRef.current;
      const serverReminder = data.reminder && { ...data.reminder, applicationId: Number(jobId) };
      const next = serverReminder
        ? current.map((item) =>
            sameId(item.id, variables.temporaryId) || sameId(item.id, serverReminder.id)
              ? { ...item, ...serverReminder }
              : item,
          )
        : current;
      queryClient.setQueryData(jobKey, next);
      commit(next);
      countRef.current?.("reminders", data.remindersCount ?? next.length);
      queryClient.setQueryData(["job-detail", userId, String(jobId)], (detail) => detail && ({
        ...detail,
        reminders: next,
        ...(data.remindersCount == null ? {} : { remindersCount: data.remindersCount }),
      }));
      queryClient.setQueriesData({ queryKey: ["reminders", userId] }, (currentData) => currentData && ({
        ...currentData,
        reminders: serverReminder
          ? updateReminderList(currentData.reminders ?? [], {
              type: variables.type === "add" ? "replace-temp" : "replace",
              id: variables.id,
              temporaryId: variables.temporaryId,
              reminder: serverReminder,
            })
          : updateReminderList(currentData.reminders ?? [], variables),
      }));
      const reminderData = queryClient.getQueryData(["reminders", userId]);
      if (reminderData?.reminders) {
        updateReminderSummaryCaches(queryClient, userId, jobId, reminderData.reminders);
      }
    },
    onError: (error, variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      commit(context?.previous ?? []);
      countRef.current?.("reminders", context?.previous?.length ?? 0);
      show(getApiError(error).message);
      variables.onError?.();
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, userId, [
        jobKey,
        ["job-detail", userId, String(jobId)],
        ["reminders", userId],
        ["jobs-list", userId],
        ["board", userId],
        ["dashboard", userId],
        ["archive-trash", userId],
      ]);
    },
  });

  const run = (type, id, data, message, callbacks = {}) => {
    const temporaryId = type === "add" ? `temp-${Date.now()}-${Math.random().toString(36).slice(2)}` : undefined;
    mutation.mutate({ type, id, data, message, temporaryId, ...callbacks });
  };
  const add = (data, callbacks) => run("add", undefined, { ...data, applicationId: Number(jobId) }, "Reminder added.", callbacks);
  const edit = (id, data, callbacks) => run("edit", id, data, "Reminder updated.", callbacks);
  const complete = (id, done = true) => run(done ? "complete" : "reopen", id, undefined, done ? "Reminder completed." : "Reminder reopened.");
  const reopen = (id) => run("reopen", id, undefined, "Reminder reopened.");
  const snooze = (id, until) => run("snooze", id, { snoozedUntil: until.toISOString() }, "Reminder snoozed.");
  const dismiss = (id) => run("dismiss", id, undefined, "Reminder dismissed.");
  const remove = (id) => run("remove", id, undefined, "Reminder deleted.");
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { status, items, retry, add, edit, complete, reopen, snooze, dismiss, remove };
}
