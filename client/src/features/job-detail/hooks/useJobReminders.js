import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";

// Loads a job's reminders while the Reminders tab is open. Each action returns true on success.
export default function useJobReminders(jobId, active, onCountChange) {
  const { show } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("loading"); // loading | success | error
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
  const updateGlobal = useCallback(
    (update) => {
      if (user?.id == null) return;
      queryClient.setQueriesData({ queryKey: ["reminders", user.id] }, (current) =>
        current ? { ...current, reminders: update(current.reminders ?? []) } : current,
      );
    },
    [queryClient, user],
  );

  // Refetches each time the tab opens, because interview changes add and move auto reminders.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    if (!loaded.current) setStatus("loading");
    api
      .get(`/jobs/${jobId}/reminders`)
      .then(({ data }) => {
        if (cancelled) return;
        commit(data.reminders);
        countRef.current?.("reminders", data.reminders.length);
        loaded.current = true;
        setStatus("success");
      })
      .catch(() => {
        if (!cancelled && !loaded.current) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [jobId, active, attempt, commit]);

  const run = async (request, optimistic, onDone, message) => {
    const rootKey = ["reminders", user?.id];
    const previous = itemsRef.current;
    let snapshots = [];
    let optimisticApplied = false;
    try {
      await queryClient.cancelQueries({ queryKey: rootKey });
      snapshots = user?.id == null ? [] : queryClient.getQueriesData({ queryKey: rootKey });
      const next = optimistic(previous);
      commit(next);
      countRef.current?.("reminders", next.length);
      optimisticApplied = true;
      if (user?.id != null) {
        queryClient.setQueriesData({ queryKey: rootKey }, (current) => current && ({
          ...current,
          reminders: optimistic(current.reminders ?? []),
        }));
      }
      const { data } = await request();
      onDone(data);
      countRef.current?.("reminders", data.remindersCount);
      show(message, { duration: 3000 });
      return true;
    } catch (err) {
      if (optimisticApplied) {
        commit(previous);
        countRef.current?.("reminders", previous.length);
      }
      for (const [key, value] of snapshots) queryClient.setQueryData(key, value);
      show(getApiError(err).message);
      return false;
    } finally {
      if (user?.id != null) await queryClient.invalidateQueries({ queryKey: rootKey });
    }
  };

  const base = `/jobs/${jobId}/reminders`;
  const replace = ({ reminder }) => {
    commit(itemsRef.current.map((r) => (String(r.id) === String(reminder.id) ? reminder : r)));
    updateGlobal((items) => items.map((item) => String(item.id) === String(reminder.id) ? reminder : item));
  };

  const add = (data) => {
    const temporaryId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return run(
      () => api.post(base, data),
      (items) => [{ ...data, id: temporaryId, applicationId: jobId, status: "pending" }, ...items],
      ({ reminder }) => {
        commit(itemsRef.current.map((item) => String(item.id) === temporaryId ? reminder : item));
        updateGlobal((items) => items.map((item) => String(item.id) === temporaryId ? reminder : item));
      },
      "Reminder added.",
    );
  };
  const edit = (reminderId, data) =>
    run(
      () => api.patch(`${base}/${reminderId}`, data),
      (items) => items.map((item) => String(item.id) === String(reminderId) ? { ...item, ...data } : item),
      replace,
      "Reminder updated.",
    );
  const complete = (reminderId, done) =>
    run(
      () => api.patch(`${base}/${reminderId}/status`, { status: done ? "done" : "pending" }),
      (items) => items.map((item) => String(item.id) === String(reminderId)
        ? { ...item, status: done ? "done" : "pending" }
        : item),
      replace,
      done ? "Reminder completed." : "Reminder reopened.",
    );
  // Same endpoint: the server deletes manual reminders and dismisses auto ones.
  const dismiss = (reminderId) =>
    run(
      () => api.delete(`${base}/${reminderId}`),
      (items) => items.filter((item) => String(item.id) !== String(reminderId)),
      () => {},
      "Reminder dismissed.",
    );
  const remove = (reminderId) =>
    run(
      () => api.delete(`${base}/${reminderId}`),
      (items) => items.filter((item) => String(item.id) !== String(reminderId)),
      () => {},
      "Reminder deleted.",
    );

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { status, items, retry, add, edit, complete, dismiss, remove };
}