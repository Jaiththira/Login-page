"use client";

import { useRouter } from "next/navigation";

type BackModuleButtonProps = {
  fallbackHref?: string;
  label?: string;
};

export default function BackModuleButton({
  fallbackHref = "/dashboard",
  label = "Previous",
}: BackModuleButtonProps) {
  const router = useRouter();

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Go to previous module"
      title="Go to previous module"
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-border)] hover:bg-[var(--bg-hover)] hover:text-[var(--accent-strong)]"
    >
      <span aria-hidden="true" className="text-sm leading-none">
        ‹
      </span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
