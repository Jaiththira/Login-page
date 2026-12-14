"use client";

import { useEffect, useState } from "react";

type AdminHeaderToolsProps = {
  searchQuery: string;
  taskView: "assigned" | "progress" | "completed" | null;
};

export default function AdminHeaderTools({
  searchQuery,
  taskView,
}: AdminHeaderToolsProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(new Date());
    updateTime();
    const timer = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const dateTime = now?.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 sm:flex-nowrap">
      <form
        action="/admin"
        method="get"
        role="search"
        className="min-w-[190px] max-w-[320px] flex-1"
      >
        {taskView && <input type="hidden" name="view" value={taskView} />}
        <div className="flex h-9 items-center gap-2 rounded-full border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-[var(--text-muted)] shadow-sm">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="size-4 shrink-0"
          >
            <circle
              cx="8.75"
              cy="8.75"
              r="5.75"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="m13 13 4 4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="search"
            name="search"
            aria-label="Search tasks or users"
            placeholder="Search tasks or users..."
            defaultValue={searchQuery}
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
          />
          <button
            type="submit"
            aria-label="Search admin dashboard"
            className="grid size-7 shrink-0 place-items-center rounded-full text-[var(--accent)] transition hover:bg-[var(--accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              ↵
            </span>
          </button>
        </div>
      </form>

      <div className="flex h-9 shrink-0 items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 text-[var(--text-secondary)] shadow-sm">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className="size-4 shrink-0 text-[var(--text-muted)]"
        >
          <rect
            x="3"
            y="4.5"
            width="14"
            height="13"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M6.5 2.75v3.5m7-3.5v3.5M3 8h14"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
        <time
          dateTime={now?.toISOString()}
          aria-label="Current local date and time"
          className="whitespace-nowrap text-[10px] font-medium tabular-nums sm:text-xs"
        >
          {dateTime ?? "-- --- ----, --:--:--"}
        </time>
      </div>
    </div>
  );
}
