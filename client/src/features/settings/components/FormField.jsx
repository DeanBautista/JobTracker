import { useId } from "react";

// Pass `options` to render a select; otherwise an input is rendered.
export default function FormField({ label, error, hint, options, className = "", ...props }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  const shared = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
    className:
      "field min-h-11.5 w-full text-base read-only:border-rule read-only:bg-tint read-only:text-muted",
    ...props,
  };

  return (
    <div className={`mb-4 min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {options ? (
        // `readOnly:` styles also match selects, so reset them here.
        <select {...shared} className="field min-h-11.5 w-full text-base">
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input {...shared} />
      )}
      {hint && (
        <p id={hintId} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-[13px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
