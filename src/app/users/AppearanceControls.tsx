"use client";

import { useEffect, useSyncExternalStore } from "react";

export const PALETTES = [
  {
    value: "aurora",
    label: "Aurora",
    gradient: "linear-gradient(90deg, #ec4899, #8b5cf6 52%, #38bdf8)",
  },
  {
    value: "ocean",
    label: "Ocean",
    gradient: "linear-gradient(90deg, #0ea5e9, #2563eb 52%, #7c3aed)",
  },
  {
    value: "berry",
    label: "Berry",
    gradient: "linear-gradient(90deg, #db2777, #c026d3 52%, #7c3aed)",
  },
  {
    value: "forest",
    label: "Forest",
    gradient: "linear-gradient(90deg, #059669, #14b8a6 52%, #84cc16)",
  },
] as const;

type Theme = "light" | "dark";
type Palette = (typeof PALETTES)[number]["value"];

const THEME_STORAGE_KEY = "forma-workspace-theme";
const PALETTE_STORAGE_KEY = "forma-standalone-admin-palette";
const APPEARANCE_CHANGE_EVENT = "forma-workspace-appearance-change";

function isPalette(value: string | null): value is Palette {
  return PALETTES.some((palette) => palette.value === value);
}

function getTheme(): Theme {
  return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark"
    ? "dark"
    : "light";
}

function getPalette(): Palette {
  const value = window.localStorage.getItem(PALETTE_STORAGE_KEY);
  return isPalette(value) ? value : "aurora";
}

function subscribeToAppearance(onChange: () => void) {
  window.addEventListener(APPEARANCE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(APPEARANCE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function notifyAppearanceChange() {
  window.dispatchEvent(new Event(APPEARANCE_CHANGE_EVENT));
}

export default function AppearanceControls({
  className = "",
}: {
  className?: string;
}) {
  const theme = useSyncExternalStore(subscribeToAppearance, getTheme, () => "light");
  const palette = useSyncExternalStore(
    subscribeToAppearance,
    getPalette,
    () => "aurora",
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.documentElement.dataset.palette = palette;
  }, [theme, palette]);

  function updateTheme(nextTheme: Theme) {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    notifyAppearanceChange();
  }

  function updatePalette(value: string) {
    if (!isPalette(value)) return;
    window.localStorage.setItem(PALETTE_STORAGE_KEY, value);
    notifyAppearanceChange();
  }

  return (
    <div className={`appearance-controls flex items-center gap-1.5 sm:gap-2 ${className}`}>
      <div
        role="group"
        aria-label="Light theme palette"
        className="flex h-9 items-center gap-1 rounded-full border border-[var(--appearance-border)] bg-[var(--appearance-surface)] px-2"
      >
        {PALETTES.map((entry) => (
          <button
            key={entry.value}
            type="button"
            aria-label={`${entry.label} color palette`}
            aria-pressed={palette === entry.value}
            title={entry.label}
            onClick={() => updatePalette(entry.value)}
            className={`grid size-6 shrink-0 place-items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--appearance-accent)] ${
              palette === entry.value
                ? "bg-[var(--appearance-hover)] ring-2 ring-[var(--appearance-accent-border)]"
                : "hover:bg-[var(--appearance-hover)]"
            }`}
          >
            <span
              aria-hidden="true"
              className="size-3.5 rounded-full"
              style={{ backgroundImage: entry.gradient }}
            />
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
        aria-pressed={theme === "dark"}
        title={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
        onClick={() => updateTheme(theme === "light" ? "dark" : "light")}
        className="grid size-9 place-items-center rounded-full border border-[var(--appearance-border)] bg-[var(--appearance-surface)] text-[var(--appearance-text)] transition hover:border-[var(--appearance-accent-border)] hover:bg-[var(--appearance-hover)] hover:text-[var(--appearance-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--appearance-accent)]"
      >
        {theme === "dark" ? (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4">
            <circle cx="10" cy="10" r="3.25" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10 2v1.5M10 16.5V18M18 10h-1.5M3.5 10H2m13.66-5.66-1.06 1.06M5.4 14.6l-1.06 1.06m11.32 0-1.06-1.06M5.4 5.4 4.34 4.34" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4">
            <path d="M16.2 12.1A6.7 6.7 0 0 1 7.9 3.8 6.8 6.8 0 1 0 16.2 12.1Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </div>
  );
}
