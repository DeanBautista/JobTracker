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

export default function ProfileSection({ active, user }) {
  const { values, errors, status, formError, handleChange, handleSubmit } = useSettingsForm({
    initialValues: {
      name: user?.name ?? "",
      role: user?.role ?? "",
      location: user?.location ?? "",
    },
    validate: validateProfile,
    onSave: updateProfile,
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
        <FormField
          label="Name *"
          name="name"
          required
          maxLength={80}
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          error={errors.name}
        />
        <div className="grid gap-x-4 sm:grid-cols-2">
          <FormField
            label="Role you are looking for"
            name="role"
            maxLength={80}
            autoComplete="organization-title"
            value={values.role}
            onChange={handleChange}
            error={errors.role}
          />
          <FormField
            label="Where"
            name="location"
            maxLength={80}
            autoComplete="address-level2"
            value={values.location}
            onChange={handleChange}
            error={errors.location}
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
      </form>
    </SettingsPanel>
  );
}
