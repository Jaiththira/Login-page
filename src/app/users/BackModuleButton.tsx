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
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#e7eaf0] bg-white px-2.5 text-xs font-medium text-[#616773] transition hover:border-[#cdd7ea] hover:bg-[#f6f8fc] hover:text-[#3e76ce]"
    >
      <span aria-hidden="true" className="text-sm leading-none">
        ‹
      </span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
