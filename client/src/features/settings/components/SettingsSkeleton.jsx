const FIELD_WIDTHS = ["w-[38%]", "w-[54%]", "w-[44%]", "w-[62%]"];

function SkeletonField({ index, className = "" }) {
  return (
    <div className={`mb-4 ${className}`}>
      <div className={`mb-2 h-3 w-24 rounded-md bg-tint motion-safe:animate-pulse ${FIELD_WIDTHS[index % FIELD_WIDTHS.length]}`} />
      <div className="h-10 rounded-md border border-rule bg-tint motion-safe:animate-pulse" />
    </div>
  );
}

export default function SettingsSkeleton() {
  return (
    <div aria-hidden="true" className="w-full max-w-[860px]">
      <header>
        <div className="h-10 w-44 rounded-lg bg-tint motion-safe:animate-pulse" />
        <div className="mt-3 h-3.5 w-[min(100%,430px)] rounded-lg bg-tint motion-safe:animate-pulse" />
      </header>

      <div className="my-6 flex gap-1 overflow-hidden rounded-full">
        {[88, 104, 96, 90, 112].map((width) => (
          <div
            key={width}
            style={{ width }}
            className="h-10 shrink-0 rounded-full bg-tint motion-safe:animate-pulse"
          />
        ))}
      </div>

      <section className="card p-[clamp(18px,3vw,28px)]">
        <div className="h-7 w-32 rounded-md bg-tint motion-safe:animate-pulse" />
        <div className="mt-2 mb-6 h-3.5 w-[min(100%,320px)] rounded-md bg-tint motion-safe:animate-pulse" />

        <div className="mb-6 flex items-center gap-4">
          <div className="size-14 shrink-0 rounded-full bg-tint motion-safe:animate-pulse" />
          <div className="w-full max-w-52">
            <div className="h-4 w-32 rounded-md bg-tint motion-safe:animate-pulse" />
            <div className="mt-2 h-3 w-44 max-w-full rounded-md bg-tint motion-safe:animate-pulse" />
          </div>
        </div>

        <SkeletonField index={0} />
        <div className="grid gap-x-4 sm:grid-cols-2">
          <SkeletonField index={1} />
          <SkeletonField index={2} />
        </div>
        <SkeletonField index={3} />
        <div className="mt-5 h-10 w-32 rounded-md bg-tint motion-safe:animate-pulse" />
      </section>
    </div>
  );
}
