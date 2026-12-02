import { useQuery } from "@tanstack/react-query";
import { fetchHasJobs } from "../api/dashboardApi";
import { dashboardQueryKeys, dashboardQueryOptions } from "./dashboardQueryOptions";

export default function useHasJobs(userId) {
  const query = useQuery({
    queryKey: dashboardQueryKeys.hasJobs(userId),
    queryFn: fetchHasJobs,
    ...dashboardQueryOptions,
    enabled: userId != null,
  });

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    value: query.data?.hasJobs ?? false,
    retry: () => query.refetch(),
  };
}