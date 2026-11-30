import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { SECTIONS } from "../utils/settingsOptions";

export default function SettingsTabs({ active }) {
  const activeRef = useRef(null);

  // On narrow screens, keep the selected tab in view.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <nav aria-label="Settings sections" className="my-6 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ul className="flex w-max gap-1 rounded-full border border-rule bg-tint p-1">
        {SECTIONS.map(({ key, label }) => {
          const isActive = key === active;
          return (
            <li key={key}>
              <Link
                ref={isActive ? activeRef : undefined}
                to={`?section=${key}`}
                replace
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full px-4.5 text-[14.5px] font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-2 ${
                  isActive ? "bg-ink text-on-ink" : "text-muted hover:text-ink"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
