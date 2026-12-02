import SkeletonCard from "@/components/ui/SkeletonCard";

const STAT_TILES = [1, 2, 3, 4];

export default function DashboardSkeleton({ includeHeader = true }) {
  return (
    <div aria-hidden="true">
      {includeHeader && (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="w-full max-w-[340px]">
            <div className="h-8 w-[72%] rounded-lg bg-tint motion-safe:animate-pulse" />
            <div className="mt-3 h-3.5 w-[86%] rounded-lg bg-tint motion-safe:animate-pulse" />
          </div>
          <div className="flex w-full gap-3 sm:w-auto">
            <div className="h-10 w-36 rounded-full bg-tint motion-safe:animate-pulse" />
            <div className="hidden h-10 w-28 rounded-md bg-tint motion-safe:animate-pulse sm:block" />
          </div>
        </div>
      )}

      <SkeletonCard lines={3} className="mb-4 min-h-32" />

      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {STAT_TILES.map((tile) => (
          <SkeletonCard key={tile} lines={3} className="min-h-28 px-5 py-4.5 max-sm:p-3.5" />
        ))}
      </div>

      <div className="grid grid-cols-12 gap-4">
        <SkeletonCard lines={6} className="col-span-12 min-h-64 md:col-span-6 xl:col-span-7" />
        <SkeletonCard lines={5} className="col-span-12 min-h-64 md:col-span-6 xl:col-span-5" />
        <SkeletonCard lines={5} className="col-span-12 min-h-56 md:col-span-6" />
        <SkeletonCard lines={5} className="col-span-12 min-h-56 md:col-span-6" />
        <SkeletonCard lines={4} className="col-span-12 min-h-48" />
      </div>
    </div>
  );
}
