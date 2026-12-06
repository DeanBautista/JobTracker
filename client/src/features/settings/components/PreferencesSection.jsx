import { updatePreferences } from "../api/settingsApi";
import useSettingsForm from "../hooks/useSettingsForm";
import { applyTheme } from "@/lib/theme";
import { getUserTimezone } from "@/lib/userTimezone";
import {
  CURRENCIES,
  LANDING_PAGES,
  THEMES,
  TIMEZONES,
} from "../utils/settingsOptions";
import FormActions from "./FormActions";
import FormField from "./FormField";
import RadioGroup from "./RadioGroup";
import SettingsPanel from "./SettingsPanel";

export default function PreferencesSection({ active, isDemo, user, onSaved, onDirtyChange }) {
  const { values, status, formError, handleChange, handleSubmit } = useSettingsForm({
    initialValues: {
      theme: user?.theme ?? "system",
      timezone: user?.timezone ?? getUserTimezone(),
      default_currency: user?.default_currency ?? "USD",
      default_page: user?.default_page ?? "dashboard",
    },
    onSave: async (formValues) => onSaved(await updatePreferences(isDemo ? { theme: formValues.theme } : formValues)),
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
      {isDemo && <p className="mb-3.5 text-[13px] text-muted">Only the theme can be changed in the demo account.</p>}
      <form onSubmit={handleSubmit}>
        <RadioGroup legend="Theme" options={THEMES} {...themeRadio} />
        <fieldset disabled={isDemo} className="min-w-0 disabled:opacity-50">
          <div className="grid gap-x-4 sm:grid-cols-2">
            <FormField label="Timezone" options={TIMEZONES} {...preferenceRadio("timezone")} />
            <FormField label="Default currency" options={CURRENCIES} {...preferenceRadio("default_currency")} />
          </div>
          <RadioGroup legend="Open after login" options={LANDING_PAGES} {...preferenceRadio("default_page")} />
        </fieldset>
        <FormActions label="Save preferences" status={status} error={formError} />
      </form>
    </SettingsPanel>
  );
}
