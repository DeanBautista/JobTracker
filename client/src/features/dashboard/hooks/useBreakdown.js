import { useQuery } from "@tanstack/react-query";
import { fetchBreakdown } from "../api/dashboardApi";
import { dashboardQueryKeys, dashboardQueryOptions } from "./dashboardQueryOptions";

const EMPTY = { sources: [], rejections: { reasons: [], topStage: null } };

export default function useBreakdown(userId, range) {
  const query = useQuery({
    queryKey: dashboardQueryKeys.breakdown(userId, range),
    queryFn: () => fetchBreakdown(range),
    ...dashboardQueryOptions,
    enabled: userId != null,
  });

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    ...(query.data ?? EMPTY),
    retry: () => query.refetch(),
  };
}