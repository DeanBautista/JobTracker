import { useCallback, useEffect, useRef, useState } from "react";

import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { notifyRemindersChanged } from "@/features/reminders/utils/remindersSync";
import { notifyJobsChanged } from "@/features/jobs/utils/jobsSync";

// Loads a job's interview rounds and owns add / edit / result / cancel. Each action returns true on success.
export default function useJobInterviews(jobId, onCountChange) {
  const { show } = useToast();
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [rounds, setRounds] = useState([]);
  const [attempt, setAttempt] = useState(0);
  const roundsRef = useRef([]);
  const countRef = useRef(onCountChange);

  useEffect(() => {
    countRef.current = onCountChange;
  });

  const commit = useCallback((next) => {
    roundsRef.current = next;
    setRounds(next);
    countRef.current?.("interviews", next.length);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    api
      .get(`/jobs/${jobId}/interviews`)
      .then(({ data }) => {
        if (cancelled) return;
        commit(data.interviews);
        setStatus("success");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [jobId, attempt, commit]);

  const run = async (request, onDone, message, toastOptions = { duration: 3000 }) => {
    try {
      const { data } = await request();
      onDone(data);
      notifyJobsChanged();
      // The server adds, moves or removes the auto reminders, so keep that badge in step too.
      if (data?.remindersCount !== undefined) {
        countRef.current?.("reminders", data.remindersCount);
        notifyRemindersChanged();
      }
      show(message, toastOptions);
      return true;
    } catch (err) {
      show(getApiError(err).message);
      return false;
    }
  };

  const replace = ({ round }) => commit(roundsRef.current.map((r) => (r.id === round.id ? round : r)));
  const base = `/jobs/${jobId}/interviews`;

  const add = (data) =>
    run(() => api.post(base, data), ({ round }) => commit([round, ...roundsRef.current]), "Interview round added.");
  const edit = (roundId, data) => run(() => api.patch(`${base}/${roundId}`, data), replace, "Interview round updated.");
  const saveResult = (roundId, data) =>
    run(() => api.patch(`${base}/${roundId}/result`, data), replace, "Result saved.");
  const reopen = (roundId) => run(() => api.patch(`${base}/${roundId}/reopen`), replace, "Interview round reopened.");
  const cancel = (roundId) =>
    run(() => api.patch(`${base}/${roundId}/cancel`), replace, "Interview round cancelled.", {
      duration: 10_000,
      action: { label: "Reopen", onClick: () => reopen(roundId) },
    });

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const restore = async (round) => {
    try {
      let { data } = await api.post(base, {
        type: round.type,
        startsAt: round.startsAt,
        timezone: round.timezone,
        durationMin: round.durationMin,
        mode: round.mode,
        location: round.location,
        prepNotes: round.prepNotes,
      });
      if (round.result) {
        data = await api
          .patch(`${base}/${data.round.id}/result`, {
            outcome: round.result.outcome,
            feedback: round.result.feedback,
            rating: round.result.rating,
          })
          .then((response) => response.data);
      }
      if (round.status === "cancelled") {
        data = await api.patch(`${base}/${data.round.id}/cancel`).then((response) => response.data);
      }
      commit([data.round, ...roundsRef.current]);
      notifyJobsChanged();
      if (data.remindersCount !== undefined) {
        countRef.current?.("reminders", data.remindersCount);
        notifyRemindersChanged();
      }
      show("Interview round restored.", { duration: 3000 });
      return true;
    } catch (err) {
      show(getApiError(err).message);
      return false;
    }
  };

  const remove = (roundId) => {
    const round = roundsRef.current.find((item) => item.id === String(roundId));
    if (!round) return Promise.resolve(false);
    return run(
      () => api.delete(`${base}/${roundId}`),
      () => commit(roundsRef.current.filter((item) => item.id !== round.id)),
      "Interview round deleted.",
      { duration: 10_000, action: { label: "Undo", onClick: () => restore(round) } },
    );
  };

  return { status, rounds, retry, add, edit, saveResult, cancel, reopen, remove };
}