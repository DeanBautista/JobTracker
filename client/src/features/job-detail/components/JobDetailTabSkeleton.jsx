function Block({ className }) {
  return <div className={`rounded-md bg-tint motion-safe:animate-pulse ${className}`} />;
}

function TimelineSkeleton() {
  return (
    <div className="rounded-lg border border-rule bg-surface px-3.5 sm:px-[18px]">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="grid grid-cols-[34px_minmax(0,1fr)] items-center gap-x-[13px] gap-y-2 border-b border-rule py-[17px] last:border-b-0 sm:grid-cols-[34px_minmax(0,1fr)_auto]">
          <Block className="size-8 rounded-full" />
          <div className="grid gap-2">
            <Block className={`h-3.5 ${index % 2 === 0 ? "w-[78%]" : "w-[62%]"}`} />
            <Block className="h-3 w-[38%]" />
          </div>
          <Block className="col-start-2 h-5 w-16 sm:col-start-3" />
        </div>
      ))}
    </div>
  );
}

function DocumentSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="rounded-lg border border-rule bg-surface p-4 sm:p-5">
          <Block className="mb-3 h-4 w-[34%]" />
          <Block className="mb-5 h-3 w-[58%]" />
          <Block className="h-10 w-full rounded-md" />
        </div>
      ))}
    </>
  );
}

function InterviewSkeleton() {
  return (
    <>
      {Array.from({ length: 2 }, (_, index) => (
        <div key={index} className="grid grid-cols-[52px_minmax(0,1fr)] gap-[11px] rounded-lg border border-rule bg-surface p-[13px] sm:grid-cols-[64px_minmax(0,1fr)] sm:gap-4 sm:p-[17px]">
          <Block className="h-[76px] rounded-[7px]" />
          <div className="grid content-start gap-3">
            <Block className="h-4 w-[52%]" />
            <Block className="h-3 w-[76%]" />
            <Block className="h-3 w-[60%]" />
            {index === 0 && <Block className="mt-1 h-8 w-28 rounded-md" />}
          </div>
        </div>
      ))}
    </>
  );
}

function ReminderSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="grid grid-cols-[20px_minmax(0,1fr)] items-center gap-3 rounded-lg border border-rule bg-surface p-4">
          <Block className="size-5 rounded-full" />
          <div className="grid gap-2">
            <Block className={`h-3.5 ${index === 1 ? "w-[54%]" : "w-[72%]"}`} />
            <Block className="h-3 w-[42%]" />
          </div>
        </div>
      ))}
    </>
  );
}

const CONTENT = {
  timeline: TimelineSkeleton,
  documents: DocumentSkeleton,
  interviews: InterviewSkeleton,
  reminders: ReminderSkeleton,
};

export default function JobDetailTabSkeleton({ section }) {
  const Skeleton = CONTENT[section];

  return (
    <div role="status" aria-busy="true" aria-label={`Loading ${section}`} className="grid gap-[18px]">
      <span className="sr-only">Loading {section}…</span>
      <div aria-hidden="true" className="grid gap-[18px]">
        <Skeleton />
      </div>
    </div>
  );
}
