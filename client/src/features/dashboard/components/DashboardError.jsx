export default function DashboardError({ onRetry }) {
  return (
    <section
      role="alert"
      aria-labelledby="dashboard-error-title"
      className="animate-rise rounded-lg border border-dashed border-muted bg-surface px-6 py-14 text-center"
    >
      <h2
        id="dashboard-error-title"
        className="font-serif text-[1.7rem] leading-[1.15] font-normal tracking-[-0.015em]"
      >
        Could not load your dashboard
      </h2>
      <p className="mx-auto mt-3 mb-6 max-w-[46ch] text-muted">
        Check your connection and try again. Your jobs are safe.
      </p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        Try again
      </button>
    </section>
  );
}
