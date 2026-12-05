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
  getJobPatch,
  nowIso,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
  fillTrashPages
} from "@/features/jobs/utils/optimisticJobCache";

// Requests run one at a time, so an Undo waits for its action instead of being ignored.
let queue = Promise.resolve();
let pending = 0;

function enqueue(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

const sameId = (a, b) => String(a) === String(b);

export default function useTrashActions({ clearSelection }) {
  const toast = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const findJob = (id) =>
    ["archive-trash", "jobs-list", "board"]
      .flatMap((root) =>
        queryClient.getQueriesData({ queryKey: [root, user?.id] })
          .flatMap(([, data]) => (Array.isArray(data) ? data : data?.jobs ?? [])),
      )
      .find((job) => sameId(job.id, id));

    const applyChange = (type, ids, jobs, at) => {
      ids.forEach((id) => applyJobCacheChange(queryClient, user?.id, {
        type,
        jobId: id,
        job: jobs.find((job) => job && sameId(job.id, id)),
        at,
      }));
      fillTrashPages(queryClient, user?.id);
    };

  const mutation = useMutation({
    mutationFn: ({ request, ids }) => enqueue(() => request(ids)),
    onMutate: async ({ action, ids, jobs, message, undo, clear }) => {
      pending += 1;
      const context = await beginJobCacheMutation(queryClient, user?.id);
      const at = nowIso();
      // Save the jobs before they leave the cache. Undo needs them.
      const before = ids.map((id) => jobs?.find((job) => job && sameId(job.id, id)) ?? findJob(id));
      applyChange(action, ids, before, at);
      if (clear) clearSelection();

      let used = false;
      const after = before.map((job) => job && { ...job, ...getJobPatch(action, job, at) });
      toast.show(message(ids.length), undo
        ? {
            action: {
              label: "Undo",
              onClick: () => {
                if (used) return;
                used = true;
                undo(ids, after);
              },
            },
          }
        : {});

      return { ...context, before, at };
    },
    onSuccess: (result, { action, ids }, context) => {
      const done = result?.ids ?? [];
      const allDone = done.length === ids.length &&
        done.every((id) => ids.some((requested) => sameId(requested, id)));
      if (done.length === 0) toast.show("Nothing changed. These jobs may have been updated elsewhere.");
      // With another action waiting, a rollback would erase it. The final refetch corrects things.
      if (!allDone && pending === 1) {
        rollbackJobCacheMutation(queryClient, context);
        applyChange(action, done, context.before, context.at);
      }
    },
    onError: (error, _variables, context) => {
      if (pending === 1) rollbackJobCacheMutation(queryClient, context);
      toast.show(getApiError(error).message);
    },
    onSettled: async () => {
      pending -= 1;
      // Refetch only after the last action, so older data can't overwrite newer changes.
      if (pending === 0) await settleJobCacheMutation(queryClient, user?.id);
    },
  });

  const run = (options) => mutation.mutate(options);

  const undoWith = (action, request, message) => (ids, jobs) =>
    run({ action, request, message, ids, jobs, clear: false });

  const unarchive = (ids) =>
    run({
      action: "unarchive",
      request: jobApi.unarchiveJobs,
      message: (n) => `Unarchived ${plural(n)}`,
      undo: undoWith("archive", jobApi.archiveJobs, (n) => `Archived ${plural(n)} again`),
      ids,
      clear: true,
    });

  // "Delete" on the Archive tab moves jobs to Trash.
  const trash = (ids) =>
    run({
      action: "trash",
      request: jobApi.trashJobs,
      message: (n) => `Moved ${plural(n)} to Trash`,
      undo: undoWith("restore", jobApi.restoreJobs, (n) => `Restored ${plural(n)}`),
      ids,
      clear: true,
    });

  const restore = (ids) =>
    run({
      action: "restore",
      request: jobApi.restoreJobs,
      message: (n) => `Restored ${plural(n)}`,
      undo: undoWith("trash", jobApi.trashJobs, (n) => `Moved ${plural(n)} back to Trash`),
      ids,
      clear: true,
    });

  // Permanent, so no Undo.
  const purge = (ids) =>
    run({
      action: "purge",
      request: trashApi.purgeJobs,
      message: (n) => `Deleted ${plural(n)} forever`,
      ids,
      clear: true,
    });

  return { unarchive, trash, restore, purge };
}