"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import AppearanceControls from "./AppearanceControls";

type AccountMenuProps = {
  username?: string | null;
  logoutAction?: string;
  signInHref?: string;
  showWorkspaceLinks?: boolean;
};

export default function AccountMenu({
  username,
  logoutAction = "/api/logout",
  signInHref = "/login",
  showWorkspaceLinks = true,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        const items = Array.from(
          menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ??
            [],
        );
        if (items.length === 0) return;
        event.preventDefault();

        const currentIndex = items.indexOf(
          document.activeElement as HTMLElement,
        );
        let nextIndex = 0;

        if (event.key === "ArrowDown") {
          nextIndex =
            currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
        } else if (event.key === "ArrowUp") {
          nextIndex =
            currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
        } else if (event.key === "End") {
          nextIndex = items.length - 1;
        }

        items[nextIndex]?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const initials = username ? username.slice(0, 2).toUpperCase() : "AC";

  return (
    <div ref={containerRef} className="relative flex items-center gap-2">
      <AppearanceControls />
      {username ? (
        <form action={logoutAction} method="post">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Sign out
          </button>
        </form>
      ) : (
        <Link
          href={signInHref}
          className="inline-flex h-9 items-center rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          Sign in
        </Link>
      )}
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={username ? `Account menu for ${username}` : "Account menu"}
        onClick={() => setOpen((current) => !current)}
        className="grid size-9 place-items-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)] transition hover:bg-[var(--accent-soft-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        {initials}
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Account options"
          className="absolute right-0 top-11 z-40 w-48 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-solid)] p-1.5 text-[var(--text-primary)] shadow-xl"
        >
          {username && (
            <div className="mb-1 border-b border-[var(--border-divider)] px-3 py-2">
              <p className="text-[10px] text-[var(--text-muted)]">Signed in as</p>
              <p className="truncate text-xs font-semibold text-[var(--text-heading)]">
                {username}
              </p>
            </div>
          )}

          {showWorkspaceLinks && (
            <>
              <Link
                href="/signup"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] focus-visible:bg-[var(--accent-soft)] focus-visible:text-[var(--accent-strong)] focus-visible:outline-none"
              >
                <span className="w-4 text-center" aria-hidden="true">
                  ＋
                </span>
                User registration
              </Link>

              <Link
                href={signInHref}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] focus-visible:bg-[var(--accent-soft)] focus-visible:text-[var(--accent-strong)] focus-visible:outline-none"
              >
                <span className="w-4 text-center" aria-hidden="true">
                  ↪
                </span>
                Sign in
              </Link>
            </>
          )}

          {username && (
            <form
              action={logoutAction}
              method="post"
              className="mt-1 border-t border-[var(--border-divider)] pt-1"
            >
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[var(--badge-danger-text)] hover:bg-[var(--badge-danger-bg)] focus-visible:bg-[var(--badge-danger-bg)] focus-visible:outline-none"
              >
                <span className="w-4 text-center" aria-hidden="true">
                  ⎋
                </span>
                Sign out
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
