import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/useAuth";
import fetchJobs from "../api/fetchJobs";
import { notifyJobsChanged } from "../utils/jobsSync";

export default function useJobs({ filters, sort, dir, page, size }) {
  const { user } = useAuth();
  const paramsKey = JSON.stringify({ ...filters, sort, dir, page, size });
  const queryKey = useMemo(
    () => ["jobs-list", user?.id, paramsKey],
    [paramsKey, user?.id],
  );
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchJobs(JSON.parse(paramsKey), { signal }),
    enabled: user?.id != null,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
  const status =
    query.data !== undefined
      ? query.isError
        ? "error"
        : "success"
      : query.isFetching || query.isPending
        ? "loading"
        : "error";
  const retry = () => {
    void query.refetch();
  };

  return {
    status,
    jobs: query.data?.jobs ?? [],
    total: query.data?.total ?? 0,
    retry,
    reload: notifyJobsChanged,
  };
}