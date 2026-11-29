const box = "mt-4 animate-rise rounded-lg border bg-surface px-6 py-14 text-center";

export function ReminderEmpty({ title, children }) {
  return (
    <div className={`${box} border-dashed border-rule`}>
      <h2 className="font-serif text-2xl">{title}</h2>
      {children}
    </div>
  );
}

export function ReminderError({ onRetry }) {
  return (
    <div role="alert" className={`${box} border-danger`}>
      <h2 className="font-serif text-2xl">Reminders did not load</h2>
      <p className="mt-2 text-muted">Something went wrong on our side. Try again in a moment.</p>
      <button type="button" className="btn mt-5" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function ReminderSkeleton() {
  return (
    <div role="status" className="mt-4 rounded-lg border border-rule bg-surface">
      <span className="sr-only">Loading reminders</span>
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden="true" className="grid animate-pulse gap-2.5 border-rule p-5 not-first-of-type:border-t">
          <span className="h-3 w-1/2 rounded bg-tint" />
          <span className="h-3 w-3/4 rounded bg-tint" />
          <span className="h-3 w-1/3 rounded bg-tint" />
        </div>
      ))}
    </div>
  );
}
