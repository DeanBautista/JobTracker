import { useCallback, useEffect, useState } from "react";
import { getDevices, signOutDevice, signOutOtherDevices } from "../api/settingsApi";

export default function useDevices() {
  const [devices, setDevices] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | error | success
  const [pendingId, setPendingId] = useState(null); // a device id, "others", or null
  const [actionError, setActionError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    getDevices()
      .then((data) => {
        if (ignore) return;
        setDevices(data);
        setStatus("success");
      })
      .catch(() => {
        if (!ignore) setStatus("error");
      });
    return () => {
      ignore = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  const run = async (id, request, keep) => {
    setPendingId(id);
    setActionError("");
    setSignedOut(false);
    try {
      await request();
      setDevices((prev) => prev.filter(keep));
      setSignedOut(true);
    } catch {
      setActionError("Could not sign out. Please try again.");
    } finally {
      setPendingId(null);
    }
  };

  return {
    devices,
    status,
    pendingId,
    actionError,
    signedOut,
    retry,
    signOut: (id) => run(id, () => signOutDevice(id), (d) => d.id !== id),
    signOutOthers: () => run("others", signOutOtherDevices, (d) => d.current),
  };
}
