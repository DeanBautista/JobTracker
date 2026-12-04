import { useCallback, useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import ReminderDialog from "../../job-detail/components/reminders/ReminderDialog";
import ReminderRow from "../components/ReminderRow";
import { ReminderEmpty, ReminderError, ReminderSkeleton } from "../components/ReminderStates";
import ReminderTabs from "../components/ReminderTabs";
import ReminderToast from "../components/ReminderToast";
import { VIEWS } from "../utils/constants";

// Route: /reminders?view=today|upcoming|overdue|completed
// Dev only: add &state=loading|error|empty|page-empty to preview a state
const TOAST_MS = 6000;

export default function RemindersPage() {
  const [params] = useSearchParams();
  const view = VIEWS.find((v) => v.id === params.get("view")) ?? VIEWS[0];
  const preview = import.meta.env.DEV ? params.get("state") : null;

  const { status, now, jobs, reminders, groups, retry, markDone, markNotDone, snooze, dismiss, remove, save } = useOutletContext();
  const [dialog, setDialog] = useState(null); // null = closed, { reminder } = open
  const [undoId, setUndoId] = useState(null);

  useEffect(() => {
    if (undoId === null) return undefined;
    const id = setTimeout(() => setUndoId(null), TOAST_MS);
    return () => clearTimeout(id);
  }, [undoId]);

  const closeDialog = useCallback(() => setDialog(null), []);
  const openNew = () => setDialog({ reminder: null });

  const loading = preview === "loading" || status === "loading";
  const failed = preview === "error" || status === "error";
  const pageEmpty = !loading && !failed && (preview === "page-empty" || reminders.length === 0);
  const rows = preview === "empty" ? [] : groups[view.id];

  let content;
  if (loading) content = <ReminderSkeleton />;
  else if (failed) content = <ReminderError onRetry={retry} />;
  else if (pageEmpty)
    content = (
      <ReminderEmpty title="No reminders yet">
        <p className="mx-auto mt-2 max-w-[46ch] text-muted">
          Reminders are created automatically for follow-ups, interviews, deadlines and stale jobs. You can also add your own.
        </p>
        <button type="button" className="btn btn-primary mt-5" onClick={openNew}>
          Add reminder
        </button>
      </ReminderEmpty>
    );
  else if (rows.length === 0) content = <ReminderEmpty title={view.empty} />;
  else
    content = (
      // The key replays the row animation when the tab changes
      <ul key={view.id} className="mt-4 rounded-lg border border-rule bg-surface">
        {rows.map((r, index) => (
          <ReminderRow
            key={r.id}
            reminder={r}
            job={jobs.find((j) => j.id === r.applicationId)}
            index={index}
            view={view.id}
            now={now}
            onDone={() => {
              markDone(r.id);
              setUndoId(r.id);
            }}
            onNotDone={() => markNotDone(r.id)}
            onSnooze={(until) => snooze(r.id, until)}
            onDismiss={() => dismiss(r.id)}
            onEdit={() => setDialog({ reminder: r })}
            onDelete={() => {
              setUndoId(null);
              remove(r.id);
            }}
          />
        ))}
      </ul>
    );

  return (
    <div className="mx-auto w-full max-w-content">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[2rem] leading-tight sm:text-[2.6rem]">Reminders</h1>
        {!pageEmpty && (
          <button type="button" className="btn btn-primary max-sm:w-full" onClick={openNew}>
            Add reminder
          </button>
        )}
      </div>

      {!pageEmpty && <ReminderTabs view={view.id} groups={preview === "empty" ? { ...groups, [view.id]: [] } : groups} showCounts={!loading && !failed} />}
      {content}

      <div role="status">
        {undoId !== null && (
          <ReminderToast
            onUndo={() => {
              markNotDone(undoId);
              setUndoId(null);
            }}
          />
        )}
      </div>

      <ReminderDialog
        open={dialog !== null}
        jobs={jobs}
        reminder={dialog?.reminder}
        initialValues={dialog?.draft}
        onClose={closeDialog}
        onSubmit={(values) => {
          const current = dialog;
          save(current.reminder?.id, values, {
            onOptimistic: closeDialog,
            onError: () => setDialog({ ...current, draft: values }),
          });
        }}
      />
    </div>
  );
}
