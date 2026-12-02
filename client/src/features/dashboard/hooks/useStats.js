import { useQuery } from "@tanstack/react-query";
import { fetchStats } from "../api/dashboardApi";
import { dashboardQueryKeys, dashboardQueryOptions } from "./dashboardQueryOptions";

export default function useStats(userId, range) {
  const query = useQuery({
    queryKey: dashboardQueryKeys.stats(userId, range),
    queryFn: () => fetchStats(range),
    ...dashboardQueryOptions,
    enabled: userId != null,
  });

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    data: query.data ?? null,
    retry: () => query.refetch(),
  };
}