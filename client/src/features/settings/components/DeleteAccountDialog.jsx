import { useEffect, useRef, useState } from "react";
import FormField from "./FormField";

// A native modal <dialog> gives focus trapping and Escape to close.
export default function DeleteAccountDialog({ name, onConfirm, onClose }) {
  const ref = useRef(null);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const matches = name !== "" && typed.trim().toLowerCase() === name.trim().toLowerCase();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!matches || deleting) return;
    setDeleting(true);
    setError("");
    try {
      await onConfirm({ confirm_name: typed.trim() });
    } catch (deleteError) {
      setError(deleteError.message || "Could not delete your account. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="delete-title"
      aria-describedby="delete-text"
      onCancel={(event) => {
        event.preventDefault();
        if (!deleting) onClose();
      }}
      // Some browsers close on a second Escape even when cancel is prevented.
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      className="m-auto w-[min(440px,calc(100vw-32px))] animate-pop rounded-[10px] border border-ink bg-paper p-[clamp(20px,3vw,28px)] text-ink shadow-float backdrop:bg-black/50"
    >
      <h2 id="delete-title" className="mb-2 font-serif text-[1.35rem] leading-tight font-medium">
        Delete your account?
      </h2>
      <p id="delete-text" className="mb-4 text-[15px] text-muted">
        All your account data and uploaded files will be permanently removed. Press Escape to cancel.
      </p>
      <form onSubmit={handleSubmit}>
        <FormField
          label="Type your name to confirm"
          type="text"
          name="confirm_name"
          required
          autoComplete="off"
          placeholder={name}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        {error && (
          <p role="alert" className="mb-3 text-sm font-medium text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" onClick={onClose} disabled={deleting} className="btn min-h-11 px-5">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!matches || deleting}
            className="btn min-h-11 border-danger bg-danger px-5 text-on-ink hover:bg-danger hover:brightness-90"
          >
            {deleting ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
