import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/useAuth";
import useToast from "@/hooks/useToast";
import { getApiError } from "@/lib/api";
import * as jobApi from "@/features/jobs/api/jobActions";
import * as trashApi from "../api/trashActions";
import { plural } from "../utils/format";
import {
  applyJobCacheChange,
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "@/features/jobs/utils/optimisticJobCache";

export default function useTrashActions({ clearSelection }) {
  const toast = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const busy = useRef(false);

  const findJob = (id) => {
    const cachedJobs = ["archive-trash", "jobs-list", "board"].flatMap((root) =>
      queryClient.getQueriesData({ queryKey: [root, user?.id] })
        .flatMap(([, data]) => Array.isArray(data) ? data : data?.jobs ?? []),
    );
    return cachedJobs.find((job) => String(job.id) === String(id));
  };

  const applyChange = (type, ids) => {
    ids.forEach((id) => applyJobCacheChange(queryClient, user?.id, {
      type,
      jobId: id,
      job: findJob(id),
    }));
  };

  const undoWith = (fn, text, type) => async (ids) => {
    let context;
    try {
      context = await beginJobCacheMutation(queryClient, user?.id);
      applyChange(type, ids);
      await fn(ids);
      await settleJobCacheMutation(queryClient, user?.id);
      toast.show(text(ids.length));
    } catch (error) {
      if (context) rollbackJobCacheMutation(queryClient, context);
      await settleJobCacheMutation(queryClient, user?.id);
      toast.show(getApiError(error).message);
    }
  };

  const run = async (task, successText, undoFn, type) => {
    if (busy.current) return;
    busy.current = true;
    const requestedIds = type.ids;
    let context;
    try {
      context = await beginJobCacheMutation(queryClient, user?.id);
      applyChange(type.action, requestedIds);
      const { ids } = await task();
      clearSelection();
      if (ids.length === 0) {
        rollbackJobCacheMutation(queryClient, context);
        toast.show("Nothing changed. These jobs may have been updated elsewhere.");
      } else {
        if (ids.length !== requestedIds.length || ids.some((id) => !requestedIds.some((requested) => String(requested) === String(id)))) {
          rollbackJobCacheMutation(queryClient, context);
          applyChange(type.action, ids);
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

  const unarchive = (ids) =>
    run(
      () => jobApi.unarchiveJobs(ids),
      (n) => `Unarchived ${plural(n)}`,
      undoWith(jobApi.archiveJobs, (n) => `Archived ${plural(n)} again`, "archive"),
      { action: "unarchive", ids },
    );

  // "Delete" on the Archive tab moves jobs to Trash.
  const trash = (ids) =>
    run(
      () => jobApi.trashJobs(ids),
      (n) => `Moved ${plural(n)} to Trash`,
      undoWith(jobApi.restoreJobs, (n) => `Restored ${plural(n)}`, "restore"),
      { action: "trash", ids },
    );

  const restore = (ids) =>
    run(
      () => jobApi.restoreJobs(ids),
      (n) => `Restored ${plural(n)}`,
      undoWith(jobApi.trashJobs, (n) => `Moved ${plural(n)} back to Trash`, "trash"),
      { action: "restore", ids },
    );

  // Permanent, so no Undo.
  const purge = (ids) =>
    run(
      () => trashApi.purgeJobs(ids),
      (n) => `Deleted ${plural(n)} forever`,
      null,
      { action: "purge", ids },
    );

  return { unarchive, trash, restore, purge };
}