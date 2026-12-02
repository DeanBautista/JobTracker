import { useQuery } from "@tanstack/react-query";
import { fetchWeekly } from "../api/dashboardApi";
import { dashboardQueryKeys, dashboardQueryOptions } from "./dashboardQueryOptions";

export default function useWeekly(userId) {
  const query = useQuery({
    queryKey: dashboardQueryKeys.weekly(userId),
    queryFn: fetchWeekly,
    ...dashboardQueryOptions,
    enabled: userId != null,
  });

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    goal: query.data?.goal ?? 5,
    counts: query.data?.counts ?? [],
    retry: () => query.refetch(),
  };
}