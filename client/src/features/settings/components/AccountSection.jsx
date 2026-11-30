import { useState } from "react";
import { deleteAccount } from "../api/settingsApi";
import DeleteAccountDialog from "./DeleteAccountDialog";
import SettingsPanel from "./SettingsPanel";

export default function AccountSection({ active, email, isDemo }) {
  const [confirming, setConfirming] = useState(false);

  const handleDelete = async (values) => {
    await deleteAccount(values);
    // TODO: clear your auth state here, then redirect to "/".
    setConfirming(false);
  };

  return (
    <SettingsPanel id="account" active={active} title="Account" lead="Close your account and remove your data.">
      {isDemo && <p className="mb-3.5 text-[13px] text-muted">Deleting is off in the demo account.</p>}
      <div className={`rounded-lg border border-danger p-4.5 ${isDemo ? "opacity-50" : ""}`}>
        <h3 className="mb-1.5 font-serif text-[1.15rem] leading-tight font-medium text-danger">Danger zone</h3>
        <p className="mb-3.5 text-[15px] text-muted">
          Deleting your account removes all your jobs, notes and reminders. This cannot be undone.
        </p>
        <button
          type="button"
          disabled={isDemo}
          onClick={() => setConfirming(true)}
          className="btn btn-danger min-h-11 px-5 text-[15px]"
        >
          Delete account
        </button>
      </div>

      {confirming && active && (
        <DeleteAccountDialog email={email} onConfirm={handleDelete} onClose={() => setConfirming(false)} />
      )}
    </SettingsPanel>
  );
}
