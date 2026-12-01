import { useEffect, useRef, useState } from "react";
import { dateTimeInTimezoneToUtc, getUserTimezone } from "@/lib/userTimezone";
import { SNOOZE_OPTIONS } from "../utils/constants";
import { snoozeDate } from "../utils/reminderDates";

const option = "flex min-h-10 w-full cursor-pointer items-center rounded px-2.5 text-left text-sm hover:bg-tint";

export default function SnoozeMenu({ id, onSnooze }) {
  const ref = useRef(null);
  const [pickError, setPickError] = useState("");

  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  // Close on outside click
  useEffect(() => {
    const onPointerDown = (e) => {
      if (!ref.current?.contains(e.target)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const choose = (until) => {
    close();
    onSnooze(until);
  };

  return (
    <details
      ref={ref}
      name="snooze"
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && ref.current.open) {
          close();
          ref.current.querySelector("summary").focus();
        }
      }}
    >
      <summary className="btn list-none border-rule bg-surface [&::-webkit-details-marker]:hidden">
        Snooze <span aria-hidden="true">▾</span>
      </summary>
      <div className="absolute top-full left-0 z-50 mt-1.5 w-64 max-w-[calc(100vw-6rem)] animate-pop rounded-lg border border-ink bg-surface p-1.5 shadow-float xl:right-0 xl:left-auto">
        {SNOOZE_OPTIONS.map((o) => (
          <button key={o.id} type="button" className={option} onClick={() => choose(snoozeDate(o.id))}>
            {o.label}
          </button>
        ))}
        <details className="mt-1 border-t border-rule pt-1">
          <summary className={option}>Pick a date</summary>
          <form
            className="grid gap-2 px-2.5 py-2"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const date = data.get("date");
              const time = data.get("time");
              if (!date || !time) {
                setPickError("Choose a date and time in the future.");
                return;
              }
              const until = dateTimeInTimezoneToUtc(date, time, getUserTimezone());
              if (!Number.isFinite(until.getTime()) || !(until > new Date())) {
                setPickError("Choose a date and time in the future.");
                return;
              }
              setPickError("");
              choose(until);
            }}
          >
            <label className="grid gap-1 text-[13px] font-medium">
              Date
              <input className="field w-full" type="date" name="date" required aria-describedby={pickError ? `snooze-${id}-error` : undefined} />
            </label>
            <label className="grid gap-1 text-[13px] font-medium">
              Time
              <input className="field w-full" type="time" name="time" required defaultValue="09:00" />
            </label>
            {pickError && (
              <p id={`snooze-${id}-error`} role="alert" className="text-[13px] font-medium text-danger">
                {pickError}
              </p>
            )}
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </form>
        </details>
      </div>
    </details>
  );
}
