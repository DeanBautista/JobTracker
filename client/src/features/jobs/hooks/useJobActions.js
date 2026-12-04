import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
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

export default function useJobActions({ jobs, clearSelection }) {
  const toast = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const [pendingMove, setPendingMove] = useState(null); // { ids, stage } waiting for a close reason

  const applyChange = (change, ids) => {
    ids.forEach((id) => {
      const job = jobs.find((item) => String(item.id) === String(id));
      const currentChange = typeof change === "function" ? change(id) : change;
      applyJobCacheChange(queryClient, user?.id, { ...currentChange, jobId: id, job });
    });
  };

  const undo = (fn, doneText, change) => async (ids) => {
    let context;
    try {
      context = await beginJobCacheMutation(queryClient, user?.id);
      applyChange(change, ids);
      await fn(ids);
      await settleJobCacheMutation(queryClient, user?.id);
      toast.show(doneText(ids.length));
    } catch (error) {
      if (context) rollbackJobCacheMutation(queryClient, context);
      await settleJobCacheMutation(queryClient, user?.id);
      toast.show(getApiError(error).message);
    }
  };

  const run = async (task, successText, undoFn, change) => {
    if (busy.current) return;
    busy.current = true;
    let context;
    try {
      context = await beginJobCacheMutation(queryClient, user?.id);
      applyChange(change, change.ids);
      const { ids } = await task();
      clearSelection();
      if (ids.length === 0) {
        rollbackJobCacheMutation(queryClient, context);
        toast.show("Nothing changed. These jobs may have been updated elsewhere.");
      } else {
        if (ids.length !== change.ids.length || ids.some((id) => !change.ids.some((requested) => String(requested) === String(id)))) {
          rollbackJobCacheMutation(queryClient, context);
          applyChange(change, ids);
        }
        toast.show(successText(ids.length), undoFn ? { action: { label: "Undo", onClick: () => undoFn(ids) } } : {});
      }
      await settleJobCacheMutation(queryClient, user?.id);
    } catch (error) {
      if (context) rollbackJobCacheMutation(queryClient, context);
      await settleJobCacheMutation(queryClient, user?.id);
      toast.show(getApiError(error).message);
    } finally {
      busy.current = false;
    }
  };

  const archive = (ids) =>
    run(
      () => api.archiveJobs(ids),
      (n) => `Archived ${plural(n)}`,
      undo(api.unarchiveJobs, (n) => `Unarchived ${plural(n)}`, { type: "unarchive" }),
      { type: "archive", ids },
    );

  const remove = (ids) =>
    run(
      () => api.trashJobs(ids),
      (n) => `Moved ${plural(n)} to Trash`,
      undo(api.restoreJobs, (n) => `Restored ${plural(n)}`, { type: "restore" }),
      { type: "trash", ids },
    );

  const sendMove = (ids, stage, details) => {
    // Remember where each job was, so Undo can put it back.
    const previous = new Map(jobs.filter((j) => ids.some((id) => String(id) === String(j.id))).map((j) => [String(j.id), j.stage]));
    const subject = ids.length === 1 ? jobs.find((j) => j.id === ids[0])?.title : null;

    const moveBack = async (moved) => {
      const groups = {};
      for (const id of moved) (groups[previous.get(String(id))] ??= []).push(id);
      await Promise.all(Object.entries(groups).map(([from, group]) => api.moveJobs(group, from)));
    };

    return run(
      () => api.moveJobs(ids, stage, details),
      (n) => `Moved ${subject ?? plural(n)} to ${STAGE_LABELS[stage]}.`,
      undo(moveBack, (n) => `Moved ${plural(n)} back.`, (id) => ({
        type: "update",
        patch: { stage: previous.get(String(id)) },
      })),
      { type: "update", ids, patch: { stage } },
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
    pendingMove,
    confirmMove,
    cancelMove: () => setPendingMove(null),
  };
}