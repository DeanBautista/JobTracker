import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import DraggableJobCard, { DropLine } from "./DraggableJobCard";
import { FiltersKeyContext } from "./FiltersKeyContext";

const BATCH = 20;

/**
 * A stack of draggable cards that draws the drop line for its stage.
 * Shared by the open columns and the expanded Closed groups.
 * Renders in batches: on scroll when autoLoad is true, otherwise with a button.
 */
export default function CardList({
  stage, jobs, dropTarget, onMove, onArchive, onDelete, className = "", autoLoad = true,
}) {
  const here = dropTarget?.stage === stage ? dropTarget : null;
  const filtersKey = useContext(FiltersKeyContext);
  const [limit, setLimit] = useState(BATCH);
  const [seenKey, setSeenKey] = useState(filtersKey);
  const listRef = useRef(null);
  const sentinelRef = useRef(null);

  if (seenKey !== filtersKey) {
    setSeenKey(filtersKey);
    setLimit(BATCH);
  }

  const visible = jobs.slice(0, limit);
  const hidden = jobs.length - visible.length;
  const firstHiddenId = jobs[limit]?.id;

  useLayoutEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [filtersKey]);

  // Re-created after each batch, so it fires again if the end is still on screen.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!autoLoad || !node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setLimit((n) => n + BATCH);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [autoLoad, limit, hidden]);

  return (
    <div ref={listRef} className={`relative flex flex-col gap-2.5 ${className}`}>
      {here && jobs.length === 0 && <DropLine edge="top" />}
      {visible.map((job, i) => {
        const last = i === visible.length - 1;
        return (
          <DraggableJobCard
            key={job.id}
            job={job}
            index={i}
            onMove={onMove}
            onArchive={onArchive}
            onDelete={onDelete}
            lineBefore={here?.beforeId === job.id}
            // Also covers "before the first hidden card", which has no element of its own.
            lineAfter={
              last && here != null &&
              (here.beforeId === null || (hidden > 0 && here.beforeId === firstHiddenId))
            }
          />
        );
      })}

      {hidden > 0 && autoLoad && <div ref={sentinelRef} aria-hidden="true" className="h-px shrink-0" />}

      {hidden > 0 && !autoLoad && (
        <button
          type="button"
          onClick={() => setLimit((n) => n + BATCH)}
          className="min-h-10 cursor-pointer rounded-md border border-dashed border-rule text-[13px] text-muted hover:bg-surface hover:text-ink"
        >
          Show more ({hidden})
        </button>
      )}
    </div>
  );
}