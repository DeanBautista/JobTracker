import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { cx } from "../../utils/cx";
import { CLOSED_STAGES } from "../../utils/boardStages";
import CountBadge from "./CountBadge";
import CardList from "./CardList";

// Collapsed: each status row in the summary is its own drop target.
function MiniDropRow({ stage, label, count, activeStage, dropTarget }) {
  const { setNodeRef } = useDroppable({ id: `stage:${stage}`, data: { kind: "row", stage } });
  const dragging = activeStage !== null;
  const isOver = dropTarget?.stage === stage;
  return (
    <span
      ref={setNodeRef}
      className={cx(
        "-mx-1.5 flex items-center justify-between gap-1 rounded-sm px-1.5 py-1.5",
        dragging &&
          (isOver && activeStage !== stage
            ? "outline-1 outline-dashed outline-accent"
            : "outline-1 outline-dashed outline-rule"),
        isOver && activeStage !== stage && "text-accent",
      )}
    >
      {label} <b className="font-mono text-[13px] leading-none font-medium">{count}</b>
    </span>
  );
}

// Expanded: each group is a drop target.
function ClosedGroup({ stage, label, jobs, activeStage, dropTarget, onMove, onArchive, onDelete }) {
  const { setNodeRef } = useDroppable({ id: `stage:${stage}`, data: { kind: "group", stage } });
  const dragging = activeStage !== null;
  const isOver = dropTarget?.stage === stage;
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`closed-${stage}`}
      className={cx(
        "grid min-h-14 content-start gap-2 rounded-lg border-2 border-dashed",
        isOver && activeStage !== stage
          ? "border-accent bg-accent-soft/40"
          : "border-transparent",
      )}
    >
      <h3
        id={`closed-${stage}`}
        className="flex items-center justify-between gap-2 border-b border-rule pb-[7px] font-serif text-base leading-[1.2] font-medium"
      >
        {label} <span className="font-mono text-[11px] leading-none text-muted">{jobs.length}</span>
      </h3>
      <CardList stage={stage} jobs={jobs} dropTarget={dropTarget} onMove={onMove} onArchive={onArchive} onDelete={onDelete} autoLoad={false} />
      {jobs.length === 0 && (
        <p className="text-[12.5px] text-muted">{dragging ? "Drop a job here" : "Nothing here yet"}</p>
      )}
    </section>
  );
}

export default function ClosedColumn({ groups, activeStage, dropTarget, onMove, onArchive, onDelete }) {
  const [open, setOpen] = useState(false);
  const dragging = activeStage !== null;
  const total = CLOSED_STAGES.reduce((n, s) => n + groups[s.value].length, 0);

  return (
    <section
      id="column-closed"
      aria-labelledby="heading-closed"
      className={cx(
        "flex h-[calc(100dvh-12rem)] min-w-0 min-h-[300px] snap-start flex-col",
        // Clip, round and border only when expanded. Collapsed, the button draws its own
        // rounded border, so a clipping parent with a different radius would cut its corners.
        open
          ? "flex-[0_0_226px] overflow-hidden rounded-[13px] border border-rule bg-board-column"
          : "flex-[0_0_156px] border-0 bg-transparent",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="closed-content"
        onClick={() => setOpen((v) => !v)}
        className={cx(
          "flex w-full shrink-0 cursor-pointer flex-col gap-3 text-left",
          open
            ? "rounded-none border-0 border-b border-rule bg-transparent px-2.5 py-2.5"
            : "min-h-[210px] rounded-lg border border-rule bg-surface px-2.5 py-3.5 max-sm:min-h-[200px]",
        )}
      >
        <span className="flex items-center justify-between gap-1.5">
          <strong id="heading-closed" className="font-serif text-[1.1rem] leading-[1.1] font-medium">Closed</strong>
          <CountBadge label={`${total} closed`}>{total}</CountBadge>
        </span>

        {!open && (
          <span className="grid gap-0.5 text-[13px] text-ink">
            {CLOSED_STAGES.map((s) => (
              <MiniDropRow key={s.value} stage={s.value} label={s.label} count={groups[s.value].length} activeStage={activeStage} dropTarget={dropTarget} />
            ))}
          </span>
        )}

        <span className="mt-auto font-mono text-xs leading-[1.3] font-medium text-ink">
          {open ? "Collapse ←" : dragging ? "Drop on a status" : "Expand to view →"}
        </span>
      </button>

      {open && (
        <div
          id="closed-content"
          className="board-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain p-2.5"
        >
          <div className="grid gap-3.5">
            {CLOSED_STAGES.map((s) => (
              <ClosedGroup
                key={s.value}
                stage={s.value}
                label={s.label}
                jobs={groups[s.value]}
                activeStage={activeStage}
                dropTarget={dropTarget}
                onMove={onMove}
                onArchive={onArchive}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}