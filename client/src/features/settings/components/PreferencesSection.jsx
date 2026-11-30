import { updatePreferences } from "../api/settingsApi";
import useSettingsForm from "../hooks/useSettingsForm";
import {
  CURRENCIES,
  DATE_FORMATS,
  LANDING_PAGES,
  THEMES,
  TIMEZONES,
  WEEK_STARTS,
} from "../utils/settingsOptions";
import FormActions from "./FormActions";
import FormField from "./FormField";
import RadioGroup from "./RadioGroup";
import SettingsPanel from "./SettingsPanel";

export default function PreferencesSection({ active, user }) {
  const { values, status, formError, handleChange, handleSubmit } = useSettingsForm({
    initialValues: {
      theme: user?.theme ?? "system",
      timezone: user?.timezone ?? "Europe/Lisbon",
      currency: user?.currency ?? "EUR",
      date_format: user?.date_format ?? "dmy",
      week_start: user?.week_start ?? "mon",
      landing: user?.landing ?? "dashboard",
    },
    onSave: updatePreferences,
  });

  const radio = (name) => ({ name, value: values[name], onChange: handleChange });

  return (
    <SettingsPanel id="preferences" active={active} title="Preferences" lead="Display and start-up choices.">
      <form onSubmit={handleSubmit}>
        <RadioGroup legend="Theme" options={THEMES} {...radio("theme")} />
        <div className="grid gap-x-4 sm:grid-cols-2">
          <FormField label="Timezone" options={TIMEZONES} {...radio("timezone")} />
          <FormField label="Default currency" options={CURRENCIES} {...radio("currency")} />
        </div>
        <RadioGroup legend="Date format" options={DATE_FORMATS} {...radio("date_format")} />
        <RadioGroup legend="Week starts on" options={WEEK_STARTS} {...radio("week_start")} />
        <RadioGroup legend="Open after login" options={LANDING_PAGES} {...radio("landing")} />
        <FormActions label="Save preferences" status={status} error={formError} />
      </form>
    </SettingsPanel>
  );
}
