export default function RadioGroup({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="mb-4.5 min-w-0">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-rule px-3.5 hover:border-ink has-checked:border-ink has-checked:bg-tint"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={onChange}
              className="size-4.5 accent-accent"
            />
            {option.label}
            {option.example && <small className="font-mono text-xs text-muted">{option.example}</small>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
