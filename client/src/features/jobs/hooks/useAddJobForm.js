import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/useAuth";
import useToast from "@/hooks/useToast";
import createJob from "../api/createJob";
import validateJob from "../utils/validateJob";
import {
  applyJobCacheChange,
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "../utils/optimisticJobCache";

const UNCERTAIN_MESSAGE =
  "We couldn't confirm the save. The job may have been added, so check your list before trying again.";

export default function useAddJobForm({ onDone, onFailure, initialFailure }) {
  const { show } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState(initialFailure?.errors ?? {});
  const [formError, setFormError] = useState(initialFailure?.formError ?? "");
  const [duplicate, setDuplicate] = useState(initialFailure?.duplicate ?? null);
  const [saving, setSaving] = useState(false);

  const mutation = useMutation({
    mutationFn: async ({ values, confirmDuplicate }) => {
      const result = await createJob(values, { confirmDuplicate });
      if (result.errors || result.duplicate) {
        const error = new Error(result.duplicate ? "This job link is already in your list." : "Check the highlighted fields.");
        error.result = result;
        throw error;
      }
      return result.job;
    },
    onMutate: async (variables) => {
      const context = await beginJobCacheMutation(queryClient, user?.id);
      applyJobCacheChange(queryClient, user?.id, {
        type: "add",
        job: variables.temporaryJob,
      });
      show("Job added.", { duration: 5000 });
      if (variables.another) {
        variables.form.reset();
        variables.onReset?.();
      } else {
        onDone();
      }
      return { ...context, temporaryId: variables.temporaryId };
    },
    onSuccess: (job, _variables, context) => {
      applyJobCacheChange(queryClient, user?.id, {
        type: "replace",
        tempId: context?.temporaryId,
        job,
      });
    },
    onError: (error, variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      const result = error.result;
      const response = error.cause?.response;
      const uncertain = Boolean(error.cause) && (!response || response.status === 504);
      const message = uncertain
        ? UNCERTAIN_MESSAGE
        : error.message || "Could not save the job. Try again.";
      show(message, uncertain ? { duration: 10000 } : undefined);
      onFailure?.(variables.values, {
        errors: result?.errors,
        duplicate: result?.duplicate,
        formError: result ? "" : message,
      });
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, user?.id);
      setSaving(false);
    },
  });

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submitter = event.nativeEvent.submitter?.name;
    const confirmDuplicate = submitter === "confirm_duplicate";
    const another = submitter === "another";
    const values = Object.fromEntries(new FormData(form));
    const found = validateJob(values);
    setErrors(found);
    setFormError("");

    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      const field = form.elements[firstInvalid];
      field?.closest("details")?.setAttribute("open", "");
      field?.focus();
      return;
    }

    setSaving(true);
    setDuplicate(null);
    const temporaryId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const now = new Date().toISOString();
    const temporaryJob = {
      id: temporaryId,
      title: values.title,
      company: values.company,
      stage: values.stage || "wishlist",
      priority: values.priority || "medium",
      mode: values.workMode || null,         // form: workMode, list: mode
      source: values.source || null,
      location: values.location || null,
      appliedAt: values.dateApplied || null, // form: dateApplied, list: appliedAt
      deadline: values.deadline || null,
      stageEnteredAt: now,
      createdAt: now,                        // for the new "added" sort
      daysInStage: 0,
      reminder: null,
      interviewAt: null,
      interviewTimezone: null,
      archived: false,
      deletedAt: null,
    };
    mutation.mutate({
      values,
      confirmDuplicate,
      another,
      form,
      temporaryId,
      temporaryJob,
      onReset: () => {
        setErrors({});
        setFormError("");
      },
    });
  }

  return {
    errors,
    formError,
    duplicate,
    saving,
    submit,
    clearDuplicate: () => setDuplicate(null),
  };
}
