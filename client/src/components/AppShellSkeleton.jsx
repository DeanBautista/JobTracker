export default function AppShellSkeleton({ label, children }) {
  return (
    <div role="status" aria-label={label} className="grid min-h-screen grid-cols-[minmax(0,1fr)] shell:grid-cols-[var(--spacing-sidebar)_minmax(0,1fr)]">
      <aside aria-hidden="true" className="hidden border-r border-rule bg-surface px-3.5 pt-5 shell:block">
        <div className="mb-8 h-8 w-36 rounded-md bg-tint motion-safe:animate-pulse" />
        <div className="grid gap-3">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="h-10 rounded-md bg-tint motion-safe:animate-pulse" />
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <div
          aria-hidden="true"
          className="flex h-14 items-center justify-between border-b border-rule px-4 shell:h-16 shell:px-7"
        >
          <div className="size-8 rounded-md bg-tint motion-safe:animate-pulse shell:hidden" />
          <div className="h-4 w-32 rounded-md bg-tint motion-safe:animate-pulse" />
          <div className="size-8 rounded-full bg-tint motion-safe:animate-pulse" />
        </div>
        <main className="mx-auto w-full max-w-content px-4 pt-5 pb-25 shell:px-7 shell:pt-7 shell:pb-18">
          {children}
        </main>
      </div>
    </div>
  );
}
