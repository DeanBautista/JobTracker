import { useQuery } from "@tanstack/react-query";
import { fetchFunnel } from "../api/dashboardApi";
import { dashboardQueryKeys, dashboardQueryOptions } from "./dashboardQueryOptions";

export default function useFunnel(userId, range) {
  const query = useQuery({
    queryKey: dashboardQueryKeys.funnel(userId, range),
    queryFn: () => fetchFunnel(range),
    ...dashboardQueryOptions,
    enabled: userId != null,
  });

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    steps: query.data?.steps ?? [],
    retry: () => query.refetch(),
  };
}