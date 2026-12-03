import { useSyncExternalStore } from "react";
import { queryClient } from "@/lib/queryClient";

let version = 0;
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Notify mounted job views and invalidate cached data, including pages that are not mounted.
export const notifyJobsChanged = () => {
  version += 1;
  listeners.forEach((listener) => listener());
  void queryClient.invalidateQueries({ queryKey: ["jobs-list"], refetchType: "all" });
  void queryClient.invalidateQueries({ queryKey: ["dashboard"], refetchType: "all" });
  void queryClient.invalidateQueries({ queryKey: ["board"], refetchType: "all" });
  void queryClient.invalidateQueries({ queryKey: ["reminders"], refetchType: "all" });
  void queryClient.invalidateQueries({ queryKey: ["archive-trash"], refetchType: "all" });
};

// Add the returned number to a fetch effect's dependencies to refetch on every change.
export const useJobsVersion = () => useSyncExternalStore(subscribe, () => version);