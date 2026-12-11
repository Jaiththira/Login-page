"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const REMEMBERED_USERNAME_KEY = "forma_remembered_username";

type SignInFormProps = {
  message: string | null;
  action?: string;
  showRegistrationLinks?: boolean;
};

export default function SignInForm({
  message,
  action = "/api/login",
  showRegistrationLinks = true,
}: SignInFormProps) {
  const usernameInput = useRef<HTMLInputElement>(null);
  const rememberUsernameInput = useRef<HTMLInputElement>(null);
  const storageErrorMessage = useRef<HTMLParagraphElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    try {
      const savedUsername = window.localStorage.getItem(REMEMBERED_USERNAME_KEY);
      if (savedUsername) {
        if (usernameInput.current) usernameInput.current.value = savedUsername;
        if (rememberUsernameInput.current) {
          rememberUsernameInput.current.checked = true;
        }
      }
    } catch {
      storageErrorMessage.current?.removeAttribute("hidden");
    }
  }, []);

  function rememberUsernamePreference() {
    try {
      const username = usernameInput.current?.value ?? "";
      if (rememberUsernameInput.current?.checked) {
        window.localStorage.setItem(REMEMBERED_USERNAME_KEY, username);
      } else {
        window.localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      }
    } catch {
      storageErrorMessage.current?.removeAttribute("hidden");
    }
  }

  function handleSubmit() {
    rememberUsernamePreference();
    setIsSubmitting(true);
  }

  return (
    <>
      {message && (
        <p
          role="alert"
          className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {message}
        </p>
      )}

      <form
        action={action}
        method="post"
        onSubmit={handleSubmit}
        aria-busy={isSubmitting}
        className="auth-form space-y-5"
      >
        <div className="auth-field space-y-2">
          <label
            htmlFor="username"
            className="block text-sm font-medium text-[#34423b]"
          >
            Username
          </label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="Enter your username"
            ref={usernameInput}
            required
            className="h-[52px] w-full rounded-xl border border-[#e3e9f2] bg-[#fbfcfe] px-4 text-sm outline-none transition placeholder:text-[#a0aaba] focus:border-[#4e86e8] focus:bg-white focus:ring-4 focus:ring-[#4e86e8]/10"
          />
        </div>

        <div className="auth-field space-y-2">
          <div className="flex items-center justify-between gap-4">
            <label
              htmlFor="password"
              className="text-sm font-medium text-[#34423b]"
            >
              Password
            </label>
            {showRegistrationLinks && (
              <Link
                href="/signup"
                className="text-xs text-[#24724d] hover:underline"
              >
                Create account
              </Link>
            )}
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            className="h-[52px] w-full rounded-xl border border-[#e3e9f2] bg-[#fbfcfe] px-4 text-sm outline-none transition placeholder:text-[#a0aaba] focus:border-[#4e86e8] focus:bg-white focus:ring-4 focus:ring-[#4e86e8]/10"
          />
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-3 text-sm text-[#58665e]">
          <input
            type="checkbox"
            ref={rememberUsernameInput}
            className="size-4 rounded border-[#cbd5ce] accent-[#4e86e8] focus:ring-[#4e86e8]"
          />
          Remember username on this device
        </label>

        <p
          ref={storageErrorMessage}
          hidden
          role="status"
          className="text-xs text-[#748079]"
        >
            Your browser does not allow saving the username. You can still sign
            in normally.
        </p>

        <label className="flex w-fit cursor-pointer items-center gap-3 text-sm text-[#58665e]">
          <input
            type="checkbox"
            name="remember"
            className="size-4 rounded border-[#cbd5ce] accent-[#4e86e8] focus:ring-[#4e86e8]"
          />
          Keep me signed in
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className="auth-submit flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#4e86e8] px-4 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(78,134,232,.2)] transition hover:bg-[#3973d4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e86e8] disabled:cursor-wait disabled:opacity-85"
        >
          {isSubmitting && <span className="auth-spinner" aria-hidden="true" />}
          <span aria-live="polite">
            {isSubmitting ? "Signing in..." : "Sign in"}
          </span>
        </button>
      </form>

      {showRegistrationLinks && (
        <p className="mt-8 text-center text-sm text-[#78837c]">
          New to Forma?{" "}
          <Link href="/signup" className="font-medium text-[#24724d] hover:underline">
            Create an account
          </Link>
        </p>
      )}
    </>
  );
}
