import { useQuery } from "@tanstack/react-query";
import { fetchUpcomingInterviews } from "../api/dashboardApi";
import { dashboardQueryKeys, dashboardQueryOptions } from "./dashboardQueryOptions";

export default function useUpcomingInterviews(userId) {
  const query = useQuery({
    queryKey: dashboardQueryKeys.upcomingInterviews(userId),
    queryFn: fetchUpcomingInterviews,
    ...dashboardQueryOptions,
    enabled: userId != null,
  });

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    interviews: query.data?.interviews ?? [],
    retry: () => query.refetch(),
  };
}
