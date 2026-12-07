"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Caught runtime error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fb] px-4 py-8 text-[#252a32]">
      <section className="w-full max-w-md rounded-[28px] bg-white p-8 shadow-[0_24px_80px_rgba(27,39,33,0.12)] sm:p-10 text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 text-xl font-bold">
          !
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
        <p className="mt-3 text-sm leading-6 text-[#727783]">
          {error.message || "An unexpected error occurred while loading this page."}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-[#24724d] px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-[#1e5f40] transition"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-[#dce3de] bg-white px-5 py-2.5 text-sm font-semibold text-[#34423b] hover:bg-gray-50 transition inline-flex items-center justify-center"
          >
            Go to Home
          </Link>
        </div>
      </section>
    </main>
  );
}
