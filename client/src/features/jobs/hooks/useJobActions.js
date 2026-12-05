import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/useAuth";
import useToast from "@/hooks/useToast";
import { getApiError } from "@/lib/api";
import * as api from "../api/jobActions";
import { REASON_STAGES, STAGE_LABELS } from "../utils/jobOptions";
import downloadFile from "@/lib/downloadFile";
import exportJobs, { exportFilteredJobs } from "../api/exportJobs";
import {
  applyJobCacheChange,
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "../utils/optimisticJobCache";

const plural = (n) => `${n} job${n === 1 ? "" : "s"}`;
const sameId = (a, b) => String(a) === String(b);

export default function useJobActions({ jobs, clearSelection }) {
  const toast = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const [pendingMove, setPendingMove] = useState(null); // { ids, stage } waiting for a close reason

  const findJob = (id) => jobs.find((job) => sameId(job.id, id));

  const snapshot = (ids) =>
    ids.flatMap((id) => {
      const job = findJob(id);
      return job ? [{ id, job }] : [];
    });

  const applyChange = (change, ids) => {
    const { jobSnapshots, patches, ids: _all, isUndo: _isUndo, ...base } = change;
    ids.forEach((id) => {
      const job = jobSnapshots?.find((item) => sameId(item.id, id))?.job ?? findJob(id);
      applyJobCacheChange(queryClient, user?.id, {
        ...base,
        isUndo: change.isUndo,
        patch: patches?.[String(id)] ?? change.patch,
        jobId: id,
        job,
      });
    });
  };

  const mutation = useMutation({
    mutationFn: ({ task }) => task(),
    onMutate: async (variables) => {
      const context = await beginJobCacheMutation(queryClient, user?.id);
      const { change, successText, undoFn, confirmed } = variables;
      applyChange(change, change.ids);
      if (variables.clearSelection) clearSelection();

      // Show the toast right away, together with the optimistic update.
      toast.show(
        successText(change.ids.length),
        undoFn
          ? {
              action: {
                label: "Undo",
                // If the first request is still running, wait for it, then undo.
                onClick: async () => {
                  const ids = await confirmed;
                  if (ids.length > 0) undoFn(ids);
                },
              },
            }
          : {},
      );
      return context;
    },
    onSuccess: (result, variables, context) => {
      const ids = result?.ids ?? [];
      const requested = variables.change.ids;
      if (ids.length === 0) {
        rollbackJobCacheMutation(queryClient, context);
        toast.show("Nothing changed. These jobs may have been updated elsewhere.");
      } else if (
        ids.length !== requested.length ||
        ids.some((id) => !requested.some((item) => sameId(item, id)))
      ) {
        rollbackJobCacheMutation(queryClient, context);
        applyChange(variables.change, ids);
      }
      busy.current = false; // release before the refetch so Undo isn't ignored
      variables.done(ids);
    },
    onError: (error, variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      toast.show(getApiError(error).message);
      busy.current = false;
      variables.done([]);
    },
    onSettled: () => settleJobCacheMutation(queryClient, user?.id),
  });

  const run = (task, successText, undoFn, change, clear = true) => {
    if (busy.current) return;
    if (
      !Array.isArray(change.ids) ||
      change.ids.length === 0 ||
      change.ids.length > 100 ||
      !change.ids.every((id) => Number.isInteger(Number(id)) && Number(id) > 0)
    ) {
      toast.show("Select one or more valid jobs, then try again.");
      return;
    }
    busy.current = true;
    let done;
    const confirmed = new Promise((resolve) => {
      done = resolve;
    });
    mutation.mutate({
      task,
      successText,
      undoFn,
      done,
      confirmed,
      change: {
        ...change,
        ids: [...change.ids],
        jobSnapshots: change.jobSnapshots ?? snapshot(change.ids),
      },
      clearSelection: clear,
    });
  };

  // `after` is how each job looks once the first action is applied.
  const undo = (fn, doneText, change, after) => (ids) => {
    const undoIds = [...ids];
    const jobSnapshots = snapshot(undoIds).map(({ id, job }) => ({ id, job: { ...job, ...after } }));
    run(() => fn(undoIds), doneText, null, { ...change, ids: undoIds, jobSnapshots, isUndo: true }, false);
  };

  const archive = (ids) =>
    run(
      () => api.archiveJobs(ids),
      (n) => `Archived ${plural(n)}`,
      undo(api.unarchiveJobs, (n) => `Unarchived ${plural(n)}`, { type: "unarchive" }, { archived: true }),
      { type: "archive", ids },
    );

  const remove = (ids) =>
    run(
      () => api.trashJobs(ids),
      (n) => `Moved ${plural(n)} to Trash`,
      undo(api.restoreJobs, (n) => `Restored ${plural(n)}`, { type: "restore" }, { deletedAt: new Date().toISOString() }),
      { type: "trash", ids },
    );

  const sendMove = (ids, stage, details) => {
    // Remember how each job was, so Undo can put it back.
    const before = new Map(snapshot(ids).map(({ id, job }) => [String(id), job]));
    const subject = ids.length === 1 ? findJob(ids[0])?.title : null;
    const after = {
      stage,
      closedReason: details?.reason ?? null,
      closingNote: details?.note ?? null,
    };

    const moveBack = async (moved) => {
      const groups = new Map();
      for (const id of moved) {
        const job = before.get(String(id));
        if (!job) continue;
        const key = JSON.stringify([job.stage, job.closedReason, job.closingNote]);
        if (!groups.has(key)) groups.set(key, { job, ids: [] });
        groups.get(key).ids.push(id);
      }
      const results = await Promise.all(
        [...groups.values()].map(({ job, ids: group }) =>
          api.moveJobs(
            group,
            job.stage,
            REASON_STAGES.includes(job.stage)
              ? { reason: job.closedReason ?? undefined, note: job.closingNote ?? undefined }
              : undefined,
          ),
        ),
      );
      // onSuccess needs the ids; without them it rolls the undo back on screen.
      return { ids: results.flatMap((result) => result?.ids ?? []) };
    };

    const patches = Object.fromEntries(
      [...before].map(([id, job]) => [
        id,
        { stage: job.stage, closedReason: job.closedReason ?? null, closingNote: job.closingNote ?? null },
      ]),
    );

    run(
      () => api.moveJobs(ids, stage, details),
      (n) => `Moved ${n === 1 && subject ? subject : plural(n)} to ${STAGE_LABELS[stage]}.`,
      undo(moveBack, (n) => `Moved ${plural(n)} back.`, { type: "update", patches }, after),
      { type: "update", ids, patch: after },
    );
  };

  const moveStage = (ids, stage) => {
    if (REASON_STAGES.includes(stage)) setPendingMove({ ids, stage });
    else sendMove(ids, stage);
  };

  const confirmMove = (details) => {
    const { ids, stage } = pendingMove;
    setPendingMove(null);
    sendMove(ids, stage, details);
  };

  const saveCsv = async (getBlob, count) => {
    if (busy.current) return;
    busy.current = true;
    try {
      downloadFile(await getBlob(), `jobs-${new Date().toLocaleDateString("en-CA")}.csv`); // en-CA = YYYY-MM-DD
      toast.show(`Exported ${plural(count)} to CSV.`);
    } catch {
      toast.show("Couldn't export. Try again.");
    } finally {
      busy.current = false;
    }
  };

  const exportSelection = (ids) => saveCsv(() => exportJobs(ids), ids.length);
  const exportFiltered = (params, count) => saveCsv(() => exportFilteredJobs(params), count);

  return {
    actions: { moveStage, archive, remove, exportSelection, exportFiltered },
    isPending: mutation.isPending,
    pendingMove,
    confirmMove,
    cancelMove: () => setPendingMove(null),
  };
}
