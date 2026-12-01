import { changePassword, setPassword } from "../api/settingsApi";
import useSettingsForm from "../hooks/useSettingsForm";
import { validateNewPassword } from "../utils/validators";
import FormActions from "./FormActions";
import FormField from "./FormField";
import SettingsPanel from "./SettingsPanel";

export default function PasswordSection({ active, hasPassword, isDemo, onSaved }) {
  const { values, errors, status, formError, handleChange, handleSubmit } = useSettingsForm({
    initialValues: hasPassword
      ? { current_password: "", new_password: "", confirm_password: "" }
      : { new_password: "", confirm_password: "" },
    validate: validateNewPassword,
    onSave: async (formValues) => {
      const user = await (hasPassword ? changePassword : setPassword)(formValues);
      onSaved?.(user);
    },
    resetOnSave: true,
  });

  const passwordProps = (name, autoComplete = "new-password") => ({
    name,
    autoComplete,
    type: "password",
    required: true,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
  });

  return (
    <SettingsPanel
      id="password"
      active={active}
      title="Password"
      lead={hasPassword ? "Use a password only you know." : "Add a password to also log in with your email."}
    >
      <form noValidate onSubmit={handleSubmit}>
        <fieldset disabled={isDemo} className="min-w-0 disabled:opacity-50">
          {hasPassword && (
            <FormField label="Current password" {...passwordProps("current_password", "current-password")} />
          )}
          <FormField
            label="New password"
            hint="At least 8 characters."
            minLength={8}
            {...passwordProps("new_password")}
          />
          <FormField
            label={hasPassword ? "Confirm new password" : "Confirm password"}
            minLength={8}
            {...passwordProps("confirm_password")}
          />
          <FormActions
            label={hasPassword ? "Change password" : "Set password"}
            status={status}
            error={formError}
          />
        </fieldset>
      </form>
      {isDemo && <p className="mt-3.5 text-[13px] text-muted">Password changes are off in the demo account.</p>}
    </SettingsPanel>
  );
}
