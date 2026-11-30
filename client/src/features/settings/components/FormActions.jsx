export function SavedMessage({ show, children = "Saved" }) {
  // The live region stays in the DOM so screen readers announce changes.
  return (
    <span role="status" className="font-mono text-[13px] font-medium text-accent">
      {show && (
        <span className="inline-block animate-pop">
          <span aria-hidden="true">✓ </span>
          {children}
        </span>
      )}
    </span>
  );
}

export default function FormActions({ label, status, error }) {
  return (
    <>
      {error && (
        <p role="alert" className="mb-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-3.5 border-t border-rule pt-4.5">
        <button
          type="submit"
          disabled={status === "saving"}
          className="btn btn-primary min-h-11 px-5 text-[15px] max-sm:flex-auto"
        >
          {status === "saving" ? "Saving…" : label}
        </button>
        <SavedMessage show={status === "saved"} />
      </div>
    </>
  );
}
