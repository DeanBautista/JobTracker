import { updateReminderSettings } from "../api/settingsApi";
import useSettingsForm from "../hooks/useSettingsForm";
import { NOTIFICATION_TYPES } from "../utils/settingsOptions";
import { validateReminders } from "../utils/validators";
import FormActions from "./FormActions";
import FormField from "./FormField";
import SettingsPanel from "./SettingsPanel";

export default function RemindersSection({ active, isDemo, user, onSaved }) {
  const notificationPrefs = user?.notification_prefs ?? {};
  const { values, errors, status, formError, handleChange, handleSubmit } = useSettingsForm({
    initialValues: {
      weekly_goal: String(user?.weekly_goal ?? 5),
      stale_days: String(user?.stale_after_days ?? 14),
      n_reminder: notificationPrefs.reminder_due ?? true,
      n_interview: notificationPrefs.interview_soon ?? true,
      n_deadline: notificationPrefs.deadline_near ?? true,
      n_stale: notificationPrefs.stale_job ?? true,
    },
    validate: validateReminders,
    onSave: async (settings) => onSaved?.(await updateReminderSettings(settings)),
  });

  const numberProps = (name) => ({
    name,
    type: "number",
    inputMode: "numeric",
    required: true,
    min: 1,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
  });

  return (
    <SettingsPanel id="reminders" active={active} title="Reminders" lead="Set your pace and choose what nudges you.">
      <form noValidate onSubmit={handleSubmit}>
        {isDemo && <p className="mb-3.5 text-[13px] text-muted">Reminder settings are off in the demo account.</p>}
        <fieldset disabled={isDemo} className="min-w-0 disabled:opacity-50">
          <div className="grid gap-x-4 sm:grid-cols-2">
            <FormField label="Weekly goal (jobs added)" max={100} {...numberProps("weekly_goal")} />
            <FormField label="Stale after (days)" max={365} {...numberProps("stale_days")} />
          </div>
          <fieldset className="mb-3 min-w-0">
            <legend className="mb-1.5 text-sm font-medium">Remind me about</legend>
            {NOTIFICATION_TYPES.map(({ key, label }) => (
              <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
                <input
                  type="checkbox"
                  name={key}
                  checked={values[key]}
                  onChange={handleChange}
                  className="size-4.5 accent-accent"
                />
                {label}
              </label>
            ))}
          </fieldset>
          <p className="mb-4 text-[13px] text-muted">Emails go only to a verified address.</p>
          <FormActions label="Save reminders" status={status} error={formError} />
        </fieldset>
      </form>
    </SettingsPanel>
  );
}
