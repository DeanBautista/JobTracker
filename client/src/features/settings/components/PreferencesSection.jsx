import { updatePreferences } from "../api/settingsApi";
import useSettingsForm from "../hooks/useSettingsForm";
import { applyTheme } from "@/lib/theme";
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

export default function PreferencesSection({ active, user, onSaved, onDirtyChange }) {
  const { values, status, formError, handleChange, handleSubmit } = useSettingsForm({
    initialValues: {
      theme: user?.theme ?? "system",
      timezone: user?.timezone ?? "UTC",
      default_currency: user?.default_currency ?? "USD",
      date_format: user?.date_format ?? "YYYY-MM-DD",
      week_start: user?.week_start ?? "mon",
      default_page: user?.default_page ?? "dashboard",
    },
    onSave: async (formValues) => onSaved(await updatePreferences(formValues)),
    onDirtyChange,
  });

  const radio = (name) => ({ name, value: values[name], onChange: handleChange });
  const handlePreferenceChange = (event) => {
    handleChange(event);
    if (event.target.name === "theme") applyTheme(event.target.value);
  };
  const themeRadio = { ...radio("theme"), onChange: handlePreferenceChange };
  const preferenceRadio = (name) => ({ name, value: values[name], onChange: handlePreferenceChange });

  return (
    <SettingsPanel id="preferences" active={active} title="Preferences" lead="Display and start-up choices.">
      <form onSubmit={handleSubmit}>
        <RadioGroup legend="Theme" options={THEMES} {...themeRadio} />
        <div className="grid gap-x-4 sm:grid-cols-2">
          <FormField label="Timezone" options={TIMEZONES} {...preferenceRadio("timezone")} />
          <FormField label="Default currency" options={CURRENCIES} {...preferenceRadio("default_currency")} />
        </div>
        <RadioGroup legend="Date format" options={DATE_FORMATS} {...preferenceRadio("date_format")} />
        <RadioGroup legend="Week starts on" options={WEEK_STARTS} {...preferenceRadio("week_start")} />
        <RadioGroup legend="Open after login" options={LANDING_PAGES} {...preferenceRadio("default_page")} />
        <FormActions label="Save preferences" status={status} error={formError} />
      </form>
    </SettingsPanel>
  );
}
