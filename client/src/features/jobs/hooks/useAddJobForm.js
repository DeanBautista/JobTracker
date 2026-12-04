import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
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

export default function useAddJobForm({ onDone }) {
  const { show } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const anotherRef = useRef(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [duplicate, setDuplicate] = useState(null);
  const [saving, setSaving] = useState(false);

  // Opens the "More details" panel if the field lives inside it.
  const focusField = (form, name) => {
    const field = form.elements[name];
    field?.closest("details")?.setAttribute("open", "");
    field?.focus();
  };

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const submitter = event.nativeEvent.submitter?.name;
    const confirmDuplicate = submitter === "confirm_duplicate";
    if (!confirmDuplicate) anotherRef.current = submitter === "another";

    const values = Object.fromEntries(new FormData(form));
    const found = validateJob(values);
    setErrors(found);
    setFormError("");

    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      focusField(form, firstInvalid);
      return;
    }

    setSaving(true);
    setDuplicate(null);
    const temporaryId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const temporaryJob = {
      ...values,
      id: temporaryId,
      title: values.title,
      company: values.company,
      stage: values.stage || "wishlist",
      archived: false,
      deletedAt: null,
    };
    let context;
    try {
      context = await beginJobCacheMutation(queryClient, user?.id);
      applyJobCacheChange(queryClient, user?.id, { type: "add", job: temporaryJob });
      const result = await createJob(values, { confirmDuplicate });

      if (result.errors) {
        rollbackJobCacheMutation(queryClient, context);
        await settleJobCacheMutation(queryClient, user?.id);
        setErrors(result.errors);
        focusField(form, Object.keys(result.errors)[0]);
        return;
      }
      if (result.duplicate) {
        rollbackJobCacheMutation(queryClient, context);
        await settleJobCacheMutation(queryClient, user?.id);
        setDuplicate(result.duplicate);
        return;
      }

      applyJobCacheChange(queryClient, user?.id, {
        type: "replace",
        tempId: temporaryId,
        job: result.job,
      });
      await settleJobCacheMutation(queryClient, user?.id);
      show("Job added.", { duration: 5000 });

      if (anotherRef.current) {
        form.reset();
        setErrors({});
        focusField(form, "title");
      } else {
        onDone();
      }
    } catch (error) {
      if (context) rollbackJobCacheMutation(queryClient, context);
      await settleJobCacheMutation(queryClient, user?.id);
      const response = error.cause?.response;
      const uncertain = Boolean(error.cause) && (!response || response.status === 504);
      const message = uncertain
        ? UNCERTAIN_MESSAGE
        : error.message || "Could not save the job. Try again.";

      setFormError(message);
      show(message, uncertain ? { duration: 10000 } : undefined);
    } finally {
      setSaving(false);
    }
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