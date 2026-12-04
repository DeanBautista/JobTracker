import { useState } from "react";

import Modal from "@/components/Modal";
import Field from "@/components/ui/Field";
import FieldGrid from "@/components/ui/FieldGrid";
import {
  dateInputParts,
  dateTimeInTimezoneToUtc,
  getUserTimezone,
  supportedTimezones,
} from "@/lib/userTimezone";

import { INTERVIEW_DURATIONS, INTERVIEW_MODES, INTERVIEW_ROUND_TYPES } from "../../utils/detailOptions";

function toLocalParts(iso, timezone) {
  if (!iso) return { date: "", time: "" };
  return dateInputParts(iso, timezone);
}

function InterviewForm({ round, initialValues, onClose, onSubmit }) {
  const defaults = initialValues ?? round;
  const timezone = defaults?.timezone ?? getUserTimezone();
  const { date, time } = toLocalParts(defaults?.startsAt, timezone);
  const [saving, setSaving] = useState(false);
  const [v, setV] = useState({
    type: defaults?.type ?? "phone_screen",
    date,
    time,
    timezone,
    duration: String(defaults?.durationMin ?? 60),
    mode: defaults?.mode ?? "video",
    location: defaults?.location ?? "",
    prepNotes: defaults?.prepNotes ?? "",
  });
  const bind = (name) => ({ value: v[name], onChange: (e) => setV((p) => ({ ...p, [name]: e.target.value })) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSubmit({
      type: v.type,
      startsAt: dateTimeInTimezoneToUtc(v.date, v.time, v.timezone).toISOString(),
      timezone: v.timezone,
      durationMin: Number(v.duration),
      mode: v.mode,
      location: v.location.trim(),
      prepNotes: v.prepNotes.trim(),
    });
    setSaving(false);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Modal.Body>
        <FieldGrid>
          <Field as="select" id="round-type" label="Round type" full required options={INTERVIEW_ROUND_TYPES} {...bind("type")} />
          <Field id="round-date" label="Date" type="date" required {...bind("date")} />
          <Field id="round-time" label="Time" type="time" required {...bind("time")} />
          <Field
            as="select"
            id="round-timezone"
            label="Timezone"
            required
            options={[
              ...new Set(["UTC", ...supportedTimezones(), v.timezone]),
            ].map((zone) => ({ value: zone, label: zone }))}
            {...bind("timezone")}
          />
          <Field as="select" id="round-duration" label="Duration" required options={INTERVIEW_DURATIONS} {...bind("duration")} />
          <Field as="select" id="round-mode" label="Mode" required options={INTERVIEW_MODES} {...bind("mode")} />
          <Field
            id="round-location"
            label="Meeting link or address"
            full
            maxLength={500}
            placeholder="https:// or office address"
            {...bind("location")}
          />
          <Field
            as="textarea"
            id="round-prep"
            label="Prep notes"
            full
            rows={3}
            maxLength={3000}
            placeholder="Topics to review, questions to ask..."
            {...bind("prepNotes")}
          />
        </FieldGrid>
      </Modal.Body>
      <Modal.Foot>
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : round ? "Save changes" : "Save round"}
        </button>
      </Modal.Foot>
    </form>
  );
}

// Add when `round` is undefined, edit (and reschedule) when given.
export default function InterviewDialog({ open, job, round, initialValues, onClose, onSubmit }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={round ? "Edit interview round" : "Add interview round"}
      description={round ? "Update the time, format, or preparation notes." : `Schedule a round for ${job.title} at ${job.company}.`}
    >
      <InterviewForm round={round} initialValues={initialValues} onClose={onClose} onSubmit={onSubmit} />
    </Modal>
  );
}