import { useCallback, useEffect, useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import {
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
  updateReminderSummaryCaches,
} from "@/features/jobs/utils/optimisticJobCache";

const UPCOMING_WINDOW = 7 * 24 * 60 * 60 * 1000;
const ROUND_LABELS = {
  phone_screen: "Phone screen",
  technical: "Technical interview",
  behavioral: "Behavioral interview",
  panel: "Panel interview",
  take_home: "Take-home",
  onsite: "Onsite interview",
  final: "Final interview",
};

function isUpcoming(round) {
  const startsAt = new Date(round.startsAt).getTime();
  const now = Date.now();
  return round.status === "scheduled" && startsAt >= now && startsAt <= now + UPCOMING_WINDOW;
}

function autoReminder(round, jobId) {
  if (!round || round.status !== "scheduled") return null;
  const startsAt = new Date(round.startsAt);
  const now = new Date();
  if (!Number.isFinite(startsAt.getTime()) || startsAt <= now) return null;
  const dayBefore = new Date(startsAt.getTime() - 24 * 60 * 60 * 1000);
  const hourBefore = new Date(startsAt.getTime() - 60 * 60 * 1000);
  const dueAt = dayBefore > now ? dayBefore : hourBefore > now ? hourBefore : now;
  return {
    id: `temp-auto-${round.id}`,
    applicationId: Number(jobId),
    title: `${ROUND_LABELS[round.type] ?? round.type} reminder`,
    note: "",
    origin: "auto_interview",
    status: "pending",
    dueAt: dueAt.toISOString(),
    completedAt: null,
    createdAt: now.toISOString(),
    hasTime: true,
    interviewAt: round.startsAt,
  };
}

function isSameAutoReminder(item, reminder) {
  return item.origin === "auto_interview" &&
    String(item.applicationId) === String(reminder.applicationId) &&
    item.title === reminder.title &&
    Math.abs(new Date(item.dueAt).getTime() - new Date(reminder.dueAt).getTime()) < 2000;
}

export default function useJobInterviews(jobId, onCountChange, job) {
  const { show } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["job-interviews", user?.id, String(jobId)], [jobId, user?.id]);
  const detailKey = useMemo(() => ["job-detail", user?.id, String(jobId)], [jobId, user?.id]);
  const dashboardKey = useMemo(() => ["dashboard", user?.id, "upcoming-interviews"], [user?.id]);
  const globalRemindersKey = useMemo(() => ["reminders", user?.id], [user?.id]);
  const countRef = useRef(onCountChange);

  useEffect(() => {
    countRef.current = onCountChange;
  });

  const query = useQuery({
    queryKey,
    queryFn: async () => (await api.get(`/jobs/${jobId}/interviews`)).data.interviews,
    enabled: user?.id != null && jobId != null,
    retry: false,
  });
  const rounds = query.data ?? [];

  useEffect(() => {
    if (query.data) countRef.current?.("interviews", query.data.length);
  }, [query.data]);

  const updateCollections = useCallback((next) => {
    queryClient.setQueryData(queryKey, next);
    queryClient.setQueryData(detailKey, (previous) =>
      previous
        ? { ...previous, interviews: next, counts: { ...previous.counts, interviews: next.length } }
        : previous,
    );
    queryClient.setQueryData(dashboardKey, (previous) => {
      if (!previous || !Array.isArray(previous.interviews)) return previous;
      const byId = new Map(
        next.filter(isUpcoming).map((round) => [
          String(round.id),
          {
            id: round.id,
            jobId: Number(jobId),
            jobTitle: job?.title ?? "",
            company: job?.company ?? "",
            type: round.type,
            mode: round.mode,
            timezone: round.timezone,
            startsAt: round.startsAt,
          },
        ]),
      );
      const current = previous.interviews.filter((item) => String(item.jobId) !== String(jobId));
      const retained = previous.interviews.filter((item) => String(item.jobId) === String(jobId) && byId.has(String(item.id)));
      const retainedIds = new Set(retained.map((item) => String(item.id)));
      return {
        ...previous,
        interviews: [
          ...current,
          ...retained.map((item) => byId.get(String(item.id))),
          ...[...byId.values()].filter((item) => !retainedIds.has(String(item.id))),
        ].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)),
      };
    });
    countRef.current?.("interviews", next.length);
  }, [dashboardKey, detailKey, job?.company, job?.title, jobId, queryClient, queryKey]);

  const updateReminderCollections = useCallback((previousRound, nextRound) => {
    const previousReminder = autoReminder(previousRound, jobId);
    const nextReminder = autoReminder(nextRound, jobId);
    const update = (items) => {
      let next = previousReminder
        ? items.filter((item) => !isSameAutoReminder(item, previousReminder))
        : items;
      if (nextReminder) {
        next = [...next.filter((item) => !isSameAutoReminder(item, nextReminder)), nextReminder];
      }
      return next;
    };

    queryClient.setQueriesData({ queryKey: globalRemindersKey }, (previous) =>
      previous ? { ...previous, reminders: update(previous.reminders ?? []) } : previous,
    );
    queryClient.setQueryData(detailKey, (previous) => {
      if (!previous) return previous;
      const count = previous.counts?.reminders ?? previous.remindersCount ?? previous.reminders?.length ?? 0;
      const nextCount = Math.max(0, count + Number(Boolean(nextReminder)) - Number(Boolean(previousReminder)));
      countRef.current?.("reminders", nextCount);
      return {
        ...previous,
        reminders: update(previous.reminders ?? []),
        remindersCount: nextCount,
        counts: { ...previous.counts, reminders: nextCount },
      };
    });
    queryClient.setQueryData(["job-reminders", user?.id, String(jobId)], (previous) =>
      Array.isArray(previous) ? update(previous) : previous,
    );
    const reminderData = queryClient.getQueryData(globalRemindersKey);
    if (reminderData?.reminders) {
      updateReminderSummaryCaches(queryClient, user?.id, jobId, reminderData.reminders);
    }
  }, [detailKey, globalRemindersKey, jobId, queryClient, user?.id]);

  const mutation = useMutation({
    mutationKey: ["job-interviews", user?.id, String(jobId)],
    mutationFn: async ({ type, roundId, data, round }) => {
      const base = `/jobs/${jobId}/interviews`;
      if (type === "add") return (await api.post(base, data)).data;
      if (type === "edit") return (await api.patch(`${base}/${roundId}`, data)).data;
      if (type === "result") return (await api.patch(`${base}/${roundId}/result`, data)).data;
      if (type === "cancel") return (await api.patch(`${base}/${roundId}/cancel`)).data;
      if (type === "reopen") return (await api.patch(`${base}/${roundId}/reopen`)).data;
      if (type === "restore") {
        let result = (await api.post(base, {
          type: round.type,
          startsAt: round.startsAt,
          timezone: round.timezone,
          durationMin: round.durationMin,
          mode: round.mode,
          location: round.location,
          prepNotes: round.prepNotes,
        })).data;
        if (round.result) {
          result = (await api.patch(`${base}/${result.round.id}/result`, {
            outcome: round.result.outcome,
            feedback: round.result.feedback,
            rating: round.result.rating,
          })).data;
        }
        if (round.status === "cancelled") {
          result = (await api.patch(`${base}/${result.round.id}/cancel`)).data;
        }
        return result;
      }
      return (await api.delete(`${base}/${roundId}`)).data;
    },
    onMutate: async (variables) => {
      const roots = [
        queryKey,
        detailKey,
        dashboardKey,
        globalRemindersKey,
        ["job-reminders", user?.id, String(jobId)],
        ["jobs-list", user?.id],
        ["board", user?.id],
        ["archive-trash", user?.id],
      ];
      const context = await beginJobCacheMutation(queryClient, user?.id, roots);
      const previous = queryClient.getQueryData(queryKey) ?? [];
      const temporaryId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const current = previous.find((item) => String(item.id) === String(variables.roundId));
      let next;

      if (variables.type === "add" || variables.type === "restore") {
        const source = variables.type === "restore" ? variables.round : variables.data;
        next = [{
          ...source,
          id: temporaryId,
          status: variables.type === "restore" ? source.status : "scheduled",
          result: source.result ?? null,
          location: source.location ?? "",
          prepNotes: source.prepNotes ?? "",
        }, ...previous];
      } else if (variables.type === "remove") {
        next = previous.filter((item) => String(item.id) !== String(variables.roundId));
      } else {
        const patch = variables.type === "result"
          ? { status: variables.data.outcome, result: variables.data }
          : variables.type === "cancel"
            ? { status: "cancelled" }
            : variables.type === "reopen"
              ? { status: "scheduled" }
              : variables.data;
        next = previous.map((item) =>
          String(item.id) === String(variables.roundId) ? { ...item, ...patch } : item,
        );
      }

      updateCollections(next);
      const optimisticRound = next.find((item) =>
        String(item.id) === String(variables.type === "add" || variables.type === "restore"
          ? temporaryId
          : variables.roundId),
      );
      updateReminderCollections(current, optimisticRound);
      show(variables.message, variables.toastOptions);
      variables.onOptimistic?.();
      return { ...context, previous, temporaryId, current };
    },
    onSuccess: (result, variables, context) => {
      const saved = result?.round;
      if (saved) {
        const id = variables.type === "add" || variables.type === "restore"
          ? context.temporaryId
          : variables.roundId;
        const next = (queryClient.getQueryData(queryKey) ?? []).map((round) =>
          String(round.id) === String(id) ? saved : round,
        );
        updateCollections(next);
        if (result.remindersCount !== undefined) {
          queryClient.setQueryData(detailKey, (previous) =>
            previous
              ? { ...previous, counts: { ...previous.counts, reminders: result.remindersCount } }
              : previous,
          );
        }
      } else if (variables.type === "remove") {
        if (result?.remindersCount !== undefined) {
          queryClient.setQueryData(detailKey, (previous) =>
            previous
              ? { ...previous, counts: { ...previous.counts, reminders: result.remindersCount } }
              : previous,
          );
        }
      }
      variables.onSuccess?.(result, context);
    },
    onError: (error, variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      updateCollections(context?.previous ?? []);
      show(getApiError(error).message);
      variables.onError?.(error);
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, user?.id, [
        queryKey,
        detailKey,
        dashboardKey,
        globalRemindersKey,
        ["job-reminders", user?.id, String(jobId)],
        ["jobs-list", user?.id],
        ["board", user?.id],
        ["archive-trash", user?.id],
      ]);
    },
  });

  const run = (type, roundId, data, message, callbacks = {}, toastOptions) =>
    mutation.mutate({ type, roundId, data, message, ...callbacks, toastOptions });
  const add = (data, callbacks) => run("add", undefined, data, "Interview round added.", callbacks);
  const edit = (roundId, data, callbacks) => run("edit", roundId, data, "Interview round updated.", callbacks);
  const saveResult = (roundId, data, callbacks) => run("result", roundId, data, "Result saved.", callbacks);
  const cancel = (roundId, callbacks) => run("cancel", roundId, undefined, "Interview round cancelled.", callbacks, {
    duration: 10_000,
    action: { label: "Reopen", onClick: () => reopen(roundId) },
  });
  const reopen = (roundId, callbacks) => run("reopen", roundId, undefined, "Interview round reopened.", callbacks);
  const restore = (round, callbacks = {}) =>
    mutation.mutate({
      type: "restore",
      round,
      message: "Interview round restored.",
      ...callbacks,
    });
  const remove = (roundId, callbacks) => {
    const round = rounds.find((item) => String(item.id) === String(roundId));
    if (!round) return;
    mutation.mutate({
      type: "remove",
      roundId,
      message: "Interview round deleted.",
      toastOptions: {
        duration: 10_000,
        action: { label: "Undo", onClick: () => restore(round) },
      },
      ...callbacks,
    });
  };
  const retry = useCallback(() => query.refetch(), [query]);

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    rounds,
    retry,
    add,
    edit,
    saveResult,
    cancel,
    reopen,
    remove,
    pending: mutation.isPending,
  };
}
