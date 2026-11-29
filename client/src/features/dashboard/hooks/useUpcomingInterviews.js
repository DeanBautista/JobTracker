import { useCallback, useEffect, useState } from "react";
import { fetchUpcomingInterviews } from "../api/dashboardApi";

export default function useUpcomingInterviews() {
  const [state, setState] = useState({ status: "loading", interviews: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;

    fetchUpcomingInterviews()
      .then((data) => !ignore && setState({ status: "success", interviews: data.interviews }))
      .catch(() => !ignore && setState({ status: "error", interviews: [] }));

    return () => {
      ignore = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState((prev) => ({ ...prev, status: "loading" }));
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
