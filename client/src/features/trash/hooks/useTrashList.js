import { useEffect, useMemo } from "react";
import { useIsMutating, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/useAuth";
import fetchTrashed from "../api/fetchTrashed";

const EMPTY = { jobs: [], counts: { archive: null, trash: null } };

// Loads one tab of the page, with both tab totals for the count badges.
export default function useTrashList({ view, page, size }) {
  const { user } = useAuth();
  const queryKey = useMemo(
    () => ["archive-trash", user?.id, view, page, size],
    [page, size, user?.id, view],
  );
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchTrashed({ view, page, size }, { signal }),
    enabled: user?.id != null,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
  const queryClient = useQueryClient();
  const mutating = useIsMutating();
  const total = query.data?.total ?? 0;

  // Load the next page early. Wait while saving, so old data isn't fetched.
  useEffect(() => {
    if (user?.id == null || mutating > 0 || total <= page * size) return;
    void queryClient.prefetchQuery({
      queryKey: ["archive-trash", user.id, view, page + 1, size],
      queryFn: ({ signal }) => fetchTrashed({ view, page: page + 1, size }, { signal }),
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
    });
  }, [queryClient, user?.id, view, page, size, total, mutating, query.dataUpdatedAt]);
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
    jobs: query.data?.jobs ?? EMPTY.jobs,
    total: query.data?.total ?? 0,
    counts: query.data?.counts ?? EMPTY.counts,
    retry,
  };
}