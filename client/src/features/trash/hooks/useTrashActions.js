import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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

  const mutation = useMutation({
    mutationFn: ({ task }) => task(),
    onMutate: async (variables) => {
      const context = await beginJobCacheMutation(queryClient, user?.id);
      applyChange(variables.type.action, variables.type.ids);
      if (variables.clearSelection) clearSelection();
      toast.show(variables.successText(variables.type.ids.length), variables.undoFn
        ? { action: { label: "Undo", onClick: () => variables.undoFn(variables.type.ids) } }
        : {});
      return context;
    },
    onSuccess: (result, variables, context) => {
      const ids = result?.ids ?? [];
      const requestedIds = variables.type.ids;
      if (ids.length === 0) {
        rollbackJobCacheMutation(queryClient, context);
        toast.show("Nothing changed. These jobs may have been updated elsewhere.");
      } else if (
        ids.length !== requestedIds.length ||
        ids.some((id) => !requestedIds.some((requested) => String(requested) === String(id)))
      ) {
        rollbackJobCacheMutation(queryClient, context);
        applyChange(variables.type.action, ids);
      }
    },
    onError: (error, _variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      toast.show(getApiError(error).message);
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, user?.id);
      busy.current = false;
    },
  });

  const run = (task, successText, undoFn, type, clear = true) => {
    if (busy.current) return;
    busy.current = true;
    mutation.mutate({ task, successText, undoFn, type, clearSelection: clear });
  };

  const undoWith = (fn, text, action) => (ids) =>
    run(() => fn(ids), text, null, { action, ids }, false);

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