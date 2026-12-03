import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getApiError } from "@/lib/api";
import { useAuth } from "../context/useAuth";
import getDefaultPagePath from "../utils/getDefaultPagePath";

export default function DemoCallout() {
  const { demoLogin } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleDemo = async () => {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const user = await demoLogin();
      navigate(getDefaultPagePath(user), { replace: true });
    } catch (err) {
      setError(getApiError(err).message);
      setLoading(false);
    }
  };

  return (
    <>
      <div className="mt-6 flex flex-col justify-between gap-4 rounded-lg border border-accent/40 bg-accent-soft p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-ink">Just looking around?</p>
          <p className="text-[13px] text-muted">Explore a sample board. No sign-up needed.</p>
        </div>
        <button
          type="button"
          onClick={handleDemo}
          disabled={loading}
          className="btn w-full border-accent bg-accent text-on-ink hover:bg-accent hover:opacity-90 sm:w-auto"
        >
          {loading ? "Signing in..." : "Try demo →"}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </>
  );
}