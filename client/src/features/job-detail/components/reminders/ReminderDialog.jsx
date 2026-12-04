import { useState } from "react";

import Modal from "@/components/Modal";
import Field from "@/components/ui/Field";
import FieldGrid from "@/components/ui/FieldGrid";
import { addCalendarDays, dateTimeInTimezoneToUtc, getUserTimezone, localDateInTimezone } from "@/lib/userTimezone";

import { splitDateTime } from "../../utils/formatters";

// Shared by job detail (pass `job`) and the Reminders page (pass `jobs`).

const DEFAULT_TIME = "09:00";
// Local-date YYYY-MM-DD (toISOString would shift the day in UTC+8)
function tomorrowInputValue() {
  return addCalendarDays(localDateInTimezone(new Date()), 1);
}

function validate(v) {
  const errors = {};
  if (!v.title.trim()) errors.title = "Enter a title.";
  if (!v.date) errors.date = "Choose a date.";
  if (!v.time) errors.time = "Choose a time.";
  return errors;
}

function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="col-span-full -mt-2 text-[13px] font-medium text-danger">
      {children}
    </p>
  );
}

function ReminderForm({ reminder, initialValues, jobs, onClose, onSubmit }) {
  const defaults = initialValues ?? reminder;
  const { date, time } = splitDateTime(defaults?.dueAt);
  const [v, setV] = useState({
    title: defaults?.title ?? "",
    date: defaults ? date : tomorrowInputValue(),
    time: defaults ? time || DEFAULT_TIME : DEFAULT_TIME,
    note: defaults?.note ?? "",
    applicationId: String(defaults?.applicationId ?? ""),
  });
  const [errors, setErrors] = useState({});

  const set = (name, value) => {
    setV((p) => ({ ...p, [name]: value }));
    setErrors((p) => ({ ...p, [name]: undefined }));
  };
  const bind = (name) => ({
    name,
    value: v[name],
    onChange: (e) => set(name, e.target.value),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `reminder-${name}-error` : undefined,
  });

  return (
    <form
      className="flex min-h-0 flex-col"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const found = validate(v);
        setErrors(found);
        const first = Object.keys(found)[0];
        if (first) {
          e.currentTarget.elements.namedItem(first)?.focus();
          return;
        }
        onSubmit({
          title: v.title.trim(),
          dueAt: dateTimeInTimezoneToUtc(v.date, v.time, getUserTimezone()).toISOString(),
          note: v.note.trim(),
          // Only sent when the job picker is shown, so job detail gets the same payload as before
          ...(jobs && { applicationId: v.applicationId ? Number(v.applicationId) : null }),
        });
      }}
    >
      <div className="overflow-y-auto px-5 py-4">
        <FieldGrid>
          <Field id="reminder-title" label="Title" full required maxLength={160} autoComplete="off" placeholder="e.g. Follow up with recruiter" {...bind("title")} />
          <FieldError id="reminder-title-error">{errors.title}</FieldError>

          {/* Each wrapper keeps the error under its own field, in one column or two */}
          <div className="grid content-start gap-3.5">
            <Field id="reminder-date" label="Due date" type="date" required {...bind("date")} />
            <FieldError id="reminder-date-error">{errors.date}</FieldError>
          </div>
          <div className="grid content-start gap-3.5">
            <Field id="reminder-time" label="Time" type="time" required {...bind("time")} />
            <FieldError id="reminder-time-error">{errors.time}</FieldError>
          </div>

          {jobs && (
            <div className="col-span-full grid gap-1.5">
              <label htmlFor="reminder-job" className="text-sm font-medium">
                Job (optional)
              </label>
              <select id="reminder-job" className="field w-full" {...bind("applicationId")}>
                <option value="">No job</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.company} - {j.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Field as="textarea" id="reminder-note" label="Note" full rows={2} maxLength={1000} placeholder="Optional details" {...bind("note")} />
        </FieldGrid>
      </div>
      <div className="flex justify-end gap-2 border-t border-rule px-5 py-3">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          {reminder ? "Save changes" : "Add reminder"}
        </button>
      </div>
    </form>
  );
}

function description(reminder, job) {
  if (reminder) return "Update the reminder date or details.";
  if (job) return `This reminder is for ${job.title} at ${job.company}.`;
  return "Add a general reminder, or link it to a job.";
}

export default function ReminderDialog({ open, job, jobs, reminder, initialValues, onClose, onSubmit }) {
  if (!open) return null; // Modal opens on mount, so unmount to close

  return (
    <Modal labelledBy="reminder-dialog-title" onClose={onClose}>
      <div className="border-b border-rule px-5 py-4">
        <h2 id="reminder-dialog-title" className="text-base font-semibold">
          {reminder ? "Edit reminder" : "Add reminder"}
        </h2>
        <p className="mt-1 text-sm text-muted">{description(reminder, job)}</p>
      </div>
      <ReminderForm key={reminder?.id ?? "new"} reminder={reminder} initialValues={initialValues} jobs={jobs} onClose={onClose} onSubmit={onSubmit} />
    </Modal>
  );
}