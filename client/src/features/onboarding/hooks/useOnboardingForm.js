import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { GOAL_DEFAULT, validateGoal, validateJob } from "../utils/validate";
import { getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import createJob from "@/features/jobs/api/createJob";
import useToast from "@/hooks/useToast";
import {
  applyJobCacheChange,
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "@/features/jobs/utils/optimisticJobCache";

// state is one of: "step1" | "step1-errors" | "step2" | "step2-errors"
export function useOnboardingForm() {
  const navigate = useNavigate();
  const { completeOnboarding, user } = useAuth();
  const queryClient = useQueryClient();
  const { show } = useToast();

  const [submitting, setSubmitting] = useState(false);
  const [finishingAction, setFinishingAction] = useState(null);
  const [state, setState] = useState("step1");
  const [errors, setErrors] = useState({});
  const [values, setValues] = useState({
    weekly_goal: String(GOAL_DEFAULT),
    desired_role: "",
    location: "",
    title: "",
    company: "",
    link: "",
    stage: "wishlist",
  });

  // If the job saved but completeOnboarding failed, a retry must not create it twice.
  const jobSavedRef = useRef(false);

  const step = state.startsWith("step1") ? 1 : 2;

  function setValue(name, value) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function finish({ withJob }) {
    if (submitting) return;
    // TODO: save weekly_goal (+ role/location)
    setSubmitting(true);
    setFinishingAction(withJob ? "job" : "skip");
    let context;
    let temporaryId;
    try {
      if (withJob && !jobSavedRef.current) {
        const jobValues = {
          title: values.title.trim(),
          company: values.company.trim(),
          link: values.link.trim(),
          stage: values.stage,
        };
        temporaryId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        context = await beginJobCacheMutation(queryClient, user?.id);
        applyJobCacheChange(queryClient, user?.id, {
          type: "add",
          job: { ...jobValues, id: temporaryId, archived: false, deletedAt: null },
        });
        const result = await createJob(jobValues);

        if (result.errors) {
          rollbackJobCacheMutation(queryClient, context);
          await settleJobCacheMutation(queryClient, user?.id);
          setErrors(result.errors);
          setState("step2-errors");
          return;
        }
        if (result.duplicate) {
          rollbackJobCacheMutation(queryClient, context);
          await settleJobCacheMutation(queryClient, user?.id);
          setErrors({ link: "You already added this link" });
          setState("step2-errors");
          return;
        }
        applyJobCacheChange(queryClient, user?.id, {
          type: "replace",
          tempId: temporaryId,
          job: result.job,
        });
        await settleJobCacheMutation(queryClient, user?.id);
        context = null;
        jobSavedRef.current = true;
      }

      await completeOnboarding();
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (context) rollbackJobCacheMutation(queryClient, context);
      if (context) await settleJobCacheMutation(queryClient, user?.id);
      // createJob throws a plain Error; completeOnboarding throws an axios error.
      const message = err.response ? getApiError(err).message : err.message;
      setErrors({ form: message });
      show(message);
    } finally {
      setSubmitting(false);
      setFinishingAction(null);
    }
  }

  function submitGoal(e) {
    e.preventDefault();
    const error = validateGoal(values.weekly_goal);
    if (error) {
      setErrors({ weekly_goal: error });
      setState("step1-errors");
      return;
    }
    setErrors({});
    setState("step2");
  }

  function submitJob(e) {
    e.preventDefault();
    const jobErrors = validateJob(values);
    if (Object.keys(jobErrors).length > 0) {
      setErrors(jobErrors);
      setState("step2-errors");
      return;
    }
    finish({ withJob: true });
  }

  function goBack() {
    setErrors({});
    setState("step1");
  }

  return {
    state,
    step,
    values,
    errors,
    submitting,
    finishingAction,
    setValue,
    submitGoal,
    submitJob,
    goBack,
    skipJob: () => finish({ withJob: false }),
  };
}
