import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

  const mutation = useMutation({
    mutationFn: (patch) => {
      const current = session.current;
      const request = current.queue.then(async () => {
        const { data } = await api.patch(`/jobs/${jobId}`, patch);
        return data.job ?? data;
      });
      current.queue = request.catch(() => {});
      return request;
    },
    onMutate: async (patch) => {
      const context = await beginJobCacheMutation(queryClient, user?.id);
      applyJobCacheChange(queryClient, user?.id, { type: "update", jobId, patch });
      return context;
    },
    onSuccess: (savedJob) => {
      queryClient.setQueryData(queryKey, (previous) => previous ? { ...previous, ...savedJob } : previous);
      applyJobCacheChange(queryClient, user?.id, { type: "update", jobId, patch: savedJob });
    },
    onError: (error, _patch, context) => {
      rollbackJobCacheMutation(queryClient, context);
      show(getApiError(error).message);
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, user?.id);
    },
  });

  const saveJob = (patch) => {
    const current = session.current;
    current.pending += 1;
    setSaveKey(`${user?.id}:${jobId}`);
    setSaveStatus("saving");
    const finish = (result) => {
      current.pending -= 1;
      if (session.current !== current) return null;
      setSaveStatus(current.pending > 0 ? "saving" : result.ok ? "saved" : "error");
      return result;
    };
    return mutation.mutateAsync(patch)
      .then((savedJob) => {
        const result = finish({ ok: true, job: savedJob });
        if (result) show("Changes saved.", { duration: 3000 });
        return result;
      })
      .catch(() => finish({ ok: false }));
  };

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
