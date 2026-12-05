import { optionLabel } from "../../utils/jobOptions";
import { getInterviewUrgency } from "@/lib/interviewUrgency";

const STAGE_DOT = {
  applied: "bg-ink",
  screening: "bg-accent",
  interview: "bg-accent",
  offer: "bg-accent",
};

const CHIP_STYLES = {
  neutral: "border-rule bg-tint text-muted",
  positive: "border-accent/30 bg-accent-soft text-accent",
  urgent: "border-danger/30 bg-danger-soft text-danger",
  warning: "border-amber/30 bg-amber-soft text-amber",
};

export function StageBadge({ stage }) {
  const isOffer = stage === "offer";

  return (
    <span
      className={`inline-flex items-center gap-[7px] rounded-full border py-[3px] pr-2.5 pl-2 text-[13px] font-medium whitespace-nowrap ${
        isOffer ? "border-accent bg-accent-soft text-accent" : "border-rule bg-paper"
      }`}
    >
      <span aria-hidden="true" className={`size-[7px] rounded-full ${STAGE_DOT[stage] ?? "bg-muted"}`} />
      {optionLabel(stage)}
    </span>
  );
}

const PRIORITY_DOT = { high: "bg-danger", medium: "bg-accent", low: "bg-rule" };

export function PriorityBadge({ priority }) {
  return (
    <span className="inline-flex items-center gap-[7px] text-[13.5px] whitespace-nowrap">
      <span aria-hidden="true" className={`size-2 rounded-[2px] ${PRIORITY_DOT[priority]}`} />
      {optionLabel(priority)}
    </span>
  );
}

export function ReminderChip({ chip, more = 0 }) {
  return (
    <div className="flex items-start gap-1.5">
      <span
        className={`inline-flex max-w-[240px] flex-wrap items-center gap-[5px] rounded-sm border px-2 py-0.5 font-mono text-[11px] leading-[1.5] font-medium ${CHIP_STYLES[chip.tone] ?? CHIP_STYLES.neutral}`}
      >
        {chip.prefix && <span className="text-accent">{chip.prefix}</span>}
        {chip.label}
      </span>
      {more > 0 && (
        <span
          title={`${more} more ${more === 1 ? "reminder" : "reminders"}`}
          aria-label={`${more} more ${more === 1 ? "reminder" : "reminders"}`}
          className="shrink-0 rounded-sm border border-rule bg-tint px-1.5 py-0.5 font-mono text-[11px] leading-[1.5] font-medium text-muted"
        >
          +{more}
        </span>
      )}
    </div>
  );
}