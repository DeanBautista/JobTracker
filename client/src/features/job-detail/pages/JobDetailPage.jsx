import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { JOB_DETAIL_SYMBOLS } from "@/components/icons/symbols";
import useToast from "@/hooks/useToast";
import StateCard from "@/components/ui/StateCard";
import JobDetailSkeleton from "../components/JobDetailSkeleton";
import JobDetailView from "../components/JobDetailView";
import useJobDetail from "../hooks/useJobDetail";
import { getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import useJobOrigin from "../hooks/useJobOrigin";
import { archiveJobs, restoreJobs, trashJobs, unarchiveJobs } from "@/features/jobs";
import {
  applyJobCacheChange,
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "@/features/jobs/utils/optimisticJobCache";

// Placeholders until the API exists. Every action takes the job id first.
const placeholderActions = {
  job: {
    archive: (id) => console.info("archive", id),
    unarchive: (id) => console.info("unarchive", id),
    restore: (id) => console.info("restore", id),
    remove: (id) => console.info("move to trash", id),
  },
  notes: {
    add: (id, text) => console.info("add note", id, text),
    edit: (id, noteId, data) => console.info("edit note", id, noteId, data),
    togglePin: (id, noteId, pinned) => console.info("pin note", id, noteId, pinned),
    remove: (id, noteId) => console.info("delete note", id, noteId),
  },
  interviews: {
    add: (id, data) => console.info("add round", id, data),
    edit: (id, roundId, data) => console.info("edit round", id, roundId, data),
    cancel: (id, roundId) => console.info("cancel round", id, roundId),
    saveResult: (id, roundId, data) => console.info("save result", id, roundId, data),
  },
  reminders: {
    add: (id, data) => console.info("add reminder", id, data),
    edit: (id, reminderId, data) => console.info("edit reminder", id, reminderId, data),
    complete: (id, reminderId, done) => console.info("complete reminder", id, reminderId, done),
    snooze: (id, reminderId) => console.info("snooze reminder", id, reminderId),
    dismiss: (id, reminderId) => console.info("dismiss reminder", id, reminderId),
    remove: (id, reminderId) => console.info("delete reminder", id, reminderId),
  },
};

export default function JobDetailPage() {
  const { id: jobId } = useParams();
  const navigate = useNavigate();
  const origin = useJobOrigin();
  const { show } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { status, job, saveStatus, saveJob, reload, patchJob } = useJobDetail(jobId);

  const actionMutation = useMutation({
    mutationFn: ({ request }) => request(),
    onMutate: async (variables) => {
      const context = await beginJobCacheMutation(queryClient, user?.id);
      applyJobCacheChange(queryClient, user?.id, variables.change);
      variables.onOptimistic();
      return context;
    },
    onSuccess: (result, _variables, context) => {
      if (result?.ids?.length === 0) {
        rollbackJobCacheMutation(queryClient, context);
        show("Nothing changed. This job may have been updated elsewhere.");
      }
    },
    onError: (error, _variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      show(getApiError(error).message);
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, user?.id);
    },
  });

  const run = (request, change, onOptimistic) =>
    actionMutation.mutate({ request, change, onOptimistic });

  const undoTrash = (id) =>
    run(
      () => restoreJobs([Number(id)]),
      { type: "restore", jobId: id, job },
      () => show("Job restored."),
    );

  const actions = {
    ...placeholderActions,
    job: {
      ...placeholderActions.job,
      archive: (id) =>
        run(() => archiveJobs([Number(id)]), { type: "archive", jobId: id, job }, () => {
          navigate(origin.to, { state: { skipLeaveGuard: true } });
          show("Job archived.");
        }),
      unarchive: (id) =>
        run(() => unarchiveJobs([Number(id)]), { type: "unarchive", jobId: id, job }, () => {
          patchJob({ archived: false });
          show("Job unarchived.");
        }),
      restore: (id) =>
        run(() => restoreJobs([Number(id)]), { type: "restore", jobId: id, job }, () => {
          patchJob({ archived: false, deletedAt: null });
          show("Job restored.");
        }),
      remove: (id) =>
        run(() => trashJobs([Number(id)]), { type: "trash", jobId: id, job }, () => {
          navigate(origin.to, { state: { skipLeaveGuard: true } });
          show("Job moved to Trash.", { action: { label: "Undo", onClick: () => undoTrash(id) } });
        }),
    },
  };

  const setCount = (key, value) => patchJob((j) => ({ counts: { ...j.counts, [key]: value } }));

  if (status === "loading") return <JobDetailSkeleton />;

  if (status === "not-found") {
    return (
      <StateCard
        icon={JOB_DETAIL_SYMBOLS.help}
        title="Job not found"
        message="This job may have been removed, or the link may be incorrect."
        action={
          <Link className="btn btn-primary" to={origin.to}>
            Back to {origin.label}
          </Link>
        }
      />
    );
  }

  if (status === "error") {
    return (
      <StateCard
        role="alert"
        icon={JOB_DETAIL_SYMBOLS.error}
        title="Could not load job"
        message="Your job details could not be loaded. Try again."
        action={
          <button type="button" className="btn" onClick={reload}>
            Try again
          </button>
        }
      />
    );
  }

  return (
    <JobDetailView
      job={job}
      actions={actions}
      saveStatus={saveStatus}
      onSave={saveJob}
      onCountChange={setCount}
    />
  );
}