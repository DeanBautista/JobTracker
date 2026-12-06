import { updateProfile } from "../api/settingsApi";
import useSettingsForm from "../hooks/useSettingsForm";
import { validateProfile } from "../utils/validators";
import FormActions from "./FormActions";
import FormField from "./FormField";
import SettingsPanel from "./SettingsPanel";

const getInitials = (name) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const letters = parts.length > 1 ? [parts[0], parts.at(-1)] : [parts[0]];
  return letters.map((p) => p[0].toUpperCase()).join("");
};

export default function ProfileSection({ active, isDemo, user, onSaved, onDirtyChange }) {
  const { values, errors, status, formError, handleChange, handleSubmit } = useSettingsForm({
    initialValues: {
      name: user?.name ?? "",
      target_role: user?.target_role ?? "",
      home_location: user?.home_location ?? "",
    },
    validate: validateProfile,
    onSave: async (formValues) => onSaved(await updateProfile(formValues)),
    onDirtyChange,
  });

  return (
    <SettingsPanel id="profile" active={active} title="Profile" lead="How you appear in Job Tracker.">
      <div className="mb-5.5 flex items-center gap-4">
        <div
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-full border border-ink bg-accent-soft font-serif text-xl font-medium text-accent"
        >
          {getInitials(values.name)}
        </div>
        <div className="min-w-0">
          <strong className="block truncate font-semibold">{values.name || "Your name"}</strong>
          <p className="text-[13px] text-muted">Initials come from your name.</p>
        </div>
      </div>

      <form noValidate onSubmit={handleSubmit}>
        {isDemo && <p className="mb-3.5 text-[13px] text-muted">Profile changes are off in the demo account.</p>}
        <fieldset disabled={isDemo} className="min-w-0 disabled:opacity-50">
          <FormField
            label="Name *"
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
          />
          <div className="grid gap-x-4 sm:grid-cols-2">
            <FormField
              label="Role you are looking for"
              name="target_role"
              maxLength={120}
              autoComplete="organization-title"
              value={values.target_role}
              onChange={handleChange}
              error={errors.target_role}
            />
            <FormField
              label="Where"
              name="home_location"
              maxLength={120}
              autoComplete="address-level2"
              value={values.home_location}
              onChange={handleChange}
              error={errors.home_location}
            />
          </div>
          <FormField
            label="Email"
            type="email"
            readOnly
            value={user?.email ?? ""}
            hint="Email changes are not supported yet."
            className={user?.is_demo ? "opacity-50" : ""}
          />
          <FormActions label="Save profile" status={status} error={formError} />
        </fieldset>
      </form>
    </SettingsPanel>
  );
}
