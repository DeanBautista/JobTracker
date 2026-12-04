import { useCallback, useEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/useAuth";
import useToast from "@/hooks/useToast";
import { fetchBoardJobs, moveJobStage } from "../api/boardApi";
import { STAGE_LABELS } from "../utils/boardStages";
import {
  archiveJobs, restoreJobs, trashJobs, unarchiveJobs,
} from "@/features/jobs";
import {
  applyJobCacheChange,
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "@/features/jobs/utils/optimisticJobCache";

const GAP = 1000;
const byPosition = (a, b) => a.position - b.position;

/**
 * Owns the board's jobs. Drag-and-drop, the "Move to" menu and Undo all go through
 * moveJob(), so persistence lives in exactly one place (moveJobStage in boardApi.js).
 *
 * moveJob is optimistic: the card moves immediately and is rolled back if the API rejects.
 *
 * Ordering: every job has a numeric `position` inside its stage. Dropping between two cards
 * gives the job the midpoint of their positions, so only that one job is written.
 */
export default function useBoardJobs({ preview } = {}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = useMemo(
    () => ["board", user?.id, "jobs", preview ?? null],
    [preview, user?.id],
  );
  const query = useQuery({
    queryKey,
    queryFn: () => fetchBoardJobs({ preview }),
    enabled: user?.id != null,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
  const toast = useToast();
  const toastId = useRef(null); // the Undo toast of the latest move
  const moveJobRef = useRef(null); // lets the Undo button call moveJob without a self-reference
  const jobs = query.data ?? [];
  const status =
    query.data !== undefined ? "success" : query.isPending ? "loading" : "error";

  const getJobs = useCallback(
    () => queryClient.getQueryData(queryKey) ?? [],
    [queryClient, queryKey],
  );

  const retry = () => {
    void query.refetch();
  };

  const patchJob = useCallback(
    (id, patch, job) => applyJobCacheChange(queryClient, user?.id, { type: "update", jobId: id, patch, job }),
    [queryClient, user?.id],
  );

  /**
   * moveJob(id, stage, options)
   *   beforeId  undefined -> top of the column (what the "Move to" menu does)
   *             null      -> bottom of the column
   *             <jobId>   -> directly above that job
   *   silent    skip the Undo toast
   *   restore   { stage, stageEnteredAt, position } to put a job back exactly (Undo)
   */
  const moveJob = useCallback(
    (id, stage, { beforeId, silent = false, restore, closing } = {}) => {
      const currentJobs = getJobs();
      const job = currentJobs.find((j) => j.id === id);
      if (!job) return;
      if (beforeId === id) return;
      const sameStage = job.stage === stage;

      // Full (unfiltered) column without the moving job, in order.
      const others = currentJobs.filter((j) => j.stage === stage && j.id !== id).sort(byPosition);

      let position;
      if (restore) {
        position = restore.position;
      } else {
        const found = beforeId == null ? -1 : others.findIndex((j) => j.id === beforeId);
        const index = beforeId === null ? others.length : found === -1 ? 0 : found;
        const prev = others[index - 1];
        const next = others[index];

        if (sameStage) {
          // Dropped back where it already is: nothing to save.
          const current = currentJobs.filter((j) => j.stage === stage).sort(byPosition);
          const reordered = [...others.slice(0, index), job, ...others.slice(index)];
          if (current.every((j, i) => j.id === reordered[i].id)) return;
        }

        position =
          prev && next ? (prev.position + next.position) / 2
          : next ? next.position - GAP
          : prev ? prev.position + GAP
          : 0;
      }

      const previous = { stage: job.stage, stageEnteredAt: job.stageEnteredAt, position: job.position };
      const patch = {
        stage,
        position,
        // Re-ordering inside a column is not a stage change, so the age keeps counting.
        stageEnteredAt: restore ? restore.stageEnteredAt : sameStage ? job.stageEnteredAt : new Date().toISOString(),
      };

      // A new move replaces the previous Undo, which would be stale now.
      if (toastId.current != null) toast.dismiss(toastId.current);
      toastId.current =
        silent || sameStage
          ? null
          : toast.show(`Moved ${job.title} to ${STAGE_LABELS[stage]}.`, {
              action: {
                label: "Undo",
                onClick: () => moveJobRef.current(id, previous.stage, { silent: true, restore: previous }),
              },
            });

      void (async () => {
        let context;
        try {
          context = await beginJobCacheMutation(queryClient, user?.id);
          patchJob(id, patch, job);
          await moveJobStage(id, { stage, position, closedReason: closing?.reason, closingNote: closing?.note });
          await settleJobCacheMutation(queryClient, user?.id);
        } catch {
          if (context) rollbackJobCacheMutation(queryClient, context);
          await settleJobCacheMutation(queryClient, user?.id);
          toast.show(`Couldn't move ${job.title}. It was put back.`);
        }
      })();
    },
    [getJobs, patchJob, queryClient, toast, user?.id],
  );

  useEffect(() => {
    moveJobRef.current = moveJob;
  }, [moveJob]);

  const dropJobs = useCallback(
    async (ids, { request, undo, type, undoType, done: verb, undone }) => {
      const currentJobs = getJobs();
      const removed = currentJobs.filter((j) => ids.some((id) => String(id) === String(j.id)));
      const label = removed.length === 1 ? removed[0].title : `${removed.length} jobs`;
      if (toastId.current != null) toast.dismiss(toastId.current);
      toastId.current = null;
      let context;

      try {
        context = await beginJobCacheMutation(queryClient, user?.id);
        ids.forEach((id) => {
          const job = removed.find((item) => String(item.id) === String(id));
          applyJobCacheChange(queryClient, user?.id, { type, jobId: id, job });
        });
        const { ids: changed } = await request(ids);
        if (changed.length === 0) {
          rollbackJobCacheMutation(queryClient, context);
          await settleJobCacheMutation(queryClient, user?.id);
          toast.show("Nothing changed. These jobs may have been updated elsewhere.");
          return;
        }
        if (changed.length !== ids.length || changed.some((id) => !ids.some((requested) => String(requested) === String(id)))) {
          rollbackJobCacheMutation(queryClient, context);
          changed.forEach((id) => {
            const job = removed.find((item) => String(item.id) === String(id));
            applyJobCacheChange(queryClient, user?.id, { type, jobId: id, job });
          });
        }
        await settleJobCacheMutation(queryClient, user?.id);
        toastId.current = toast.show(`${verb} ${label}.`, {
          action: {
            label: "Undo",
            onClick: async () => {
              let undoContext;
              try {
                undoContext = await beginJobCacheMutation(queryClient, user?.id);
                changed.forEach((id) => {
                  const job = removed.find((item) => String(item.id) === String(id));
                  applyJobCacheChange(queryClient, user?.id, { type: undoType, jobId: id, job });
                });
                await undo(changed);
                await settleJobCacheMutation(queryClient, user?.id);
                toast.show(`${undone} ${label}.`);
              } catch {
                if (undoContext) rollbackJobCacheMutation(queryClient, undoContext);
                await settleJobCacheMutation(queryClient, user?.id);
                toast.show("Couldn't undo. Try again.");
              }
            },
          },
        });
      } catch {
        if (context) rollbackJobCacheMutation(queryClient, context);
        await settleJobCacheMutation(queryClient, user?.id);
        toast.show("Couldn't complete that. The cards were put back.");
      }
    },
    [getJobs, queryClient, toast, user],
  );

  const archive = (ids) =>
    dropJobs(ids, {
      request: archiveJobs,
      undo: unarchiveJobs,
      type: "archive",
      undoType: "unarchive",
      done: "Archived",
      undone: "Unarchived",
    });

  const remove = (ids) =>
    dropJobs(ids, {
      request: trashJobs,
      undo: restoreJobs,
      type: "trash",
      undoType: "restore",
      done: "Moved to Trash:",
      undone: "Restored",
    });

  return { status, jobs, retry, moveJob, archive, remove };
}