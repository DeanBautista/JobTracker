import { queryClient } from "@/lib/queryClient";

export const notifyRemindersChanged = () => {
  void queryClient.invalidateQueries({ queryKey: ["reminders"], refetchType: "all" });
};
