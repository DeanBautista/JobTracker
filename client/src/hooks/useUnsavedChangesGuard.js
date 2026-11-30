import { useCallback, useEffect, useState } from "react";
import { useBlocker } from "react-router-dom";
import { isForcedReload, registerLeaveGuard } from "@/lib/leaveGuard";

export default function useUnsavedChangesGuard(when) {
  const [pendingAction, setPendingAction] = useState(null);

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation, historyAction }) => {
        const skip = historyAction !== "POP" && nextLocation.state?.skipLeaveGuard;
        return when && !skip && currentLocation.pathname !== nextLocation.pathname;
      },
      [when]
    )
  );

  useEffect(() => {
    if (!when) return;

    const handleBeforeUnload = (event) => {
      if (isForcedReload()) return;
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [when]);

  useEffect(() => {
    if (!when) return;
    return registerLeaveGuard((action) => setPendingAction(() => action));
  }, [when]);

  const open = blocker.state === "blocked" || pendingAction !== null;

  const stay = () => {
    setPendingAction(null);
    if (blocker.state === "blocked") blocker.reset();
  };

  const leave = () => {
    if (pendingAction) {
      setPendingAction(null);
      pendingAction();
    } else if (blocker.state === "blocked") {
      blocker.proceed();
    }
  };

  // Continue a blocked navigation once a pending save clears the dirty state.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!when && open) leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [when, open]);

  return { open, stay, leave };
}
