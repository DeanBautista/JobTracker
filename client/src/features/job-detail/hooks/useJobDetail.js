import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import {
  applyJobCacheChange,
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "@/features/jobs/utils/optimisticJobCache";

/**
 * Loads one job and owns save requests.
 *   status:     "loading" | "success" | "not-found" | "error"
 *   saveStatus: "saved" | "saving" | "error"
 *   saveJob resolves to { ok: true, job }, { ok: false },
 *   or null if a different job has since been loaded.
 */
export default function useJobDetail(jobId) {
  const { show } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["job-detail", user?.id, String(jobId)], [jobId, user?.id]);
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get(`/jobs/${jobId}`);
      // Stopgap: tabs still read these arrays until their endpoints are wired.
      return { notes: [], documents: [], interviews: [], reminders: [], timeline: [], fileLibrary: [], ...data };
    },
    enabled: user?.id != null && jobId != null,
    retry: false,
  });
  const [saveStatusValue, setSaveStatus] = useState("saved");
  const [saveKey, setSaveKey] = useState(`${user?.id}:${jobId}`);
  const session = useRef({ queue: Promise.resolve(), pending: 0 });
  useEffect(() => {
    session.current = { queue: Promise.resolve(), pending: 0 };
  }, [jobId, user?.id]);
  const job = query.data ?? null;
  const saveStatus = saveKey === `${user?.id}:${jobId}` ? saveStatusValue : "saved";
  const status = query.data !== undefined
    ? "success"
    : query.isPending || query.isFetching
      ? "loading"
      : query.error?.response?.status === 404 || query.error?.response?.status === 422
        ? "not-found"
        : "error";

  const saveJob = useCallback(
    (patch) => {
      const current = session.current;
      current.pending += 1;
      setSaveKey(`${user?.id}:${jobId}`);
      setSaveStatus("saving");

      const finish = (result) => {
        current.pending -= 1;
        if (session.current !== current) return null;
        if (current.pending > 0) setSaveStatus("saving");
        else setSaveStatus(result.ok ? "saved" : "error");
        return result;
      };

      const request = current.queue.then(async () => {
        let context;
        try {
          context = await beginJobCacheMutation(queryClient, user?.id);
          const change = { type: "update", jobId, patch };
          applyJobCacheChange(queryClient, user?.id, change);
          const { data } = await api.patch(`/jobs/${jobId}`, patch);
          const savedJob = data.job ?? data;
          queryClient.setQueryData(queryKey, (previous) => ({ ...previous, ...savedJob }));
          applyJobCacheChange(queryClient, user?.id, {
            type: "update",
            jobId,
            patch: savedJob,
          });
          await settleJobCacheMutation(queryClient, user?.id);
          show("Changes saved.", { duration: 3000 });
          return finish({ ok: true, job: savedJob });
        } catch (err) {
          if (context) rollbackJobCacheMutation(queryClient, context);
          await settleJobCacheMutation(queryClient, user?.id);
          show(getApiError(err).message);
          return finish({ ok: false });
        }
      });

      current.queue = request;
      return request;
    },
    [jobId, queryClient, queryKey, show, user],
  );

  const reload = query.refetch;

  const patchJob = useCallback((partial) => {
    queryClient.setQueryData(queryKey, (previous) =>
      previous
        ? { ...previous, ...(typeof partial === "function" ? partial(previous) : partial) }
        : previous,
    );
  }, [queryClient, queryKey]);

  return { status, job, saveStatus, saveJob, reload, patchJob };
}