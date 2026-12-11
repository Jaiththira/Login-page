"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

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
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={username ? `Account menu for ${username}` : "Account menu"}
        onClick={() => setOpen((current) => !current)}
        className="grid size-9 place-items-center rounded-full bg-[#edf3ff] text-xs font-bold text-[#4e86e8] transition hover:bg-[#dfeaff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e86e8]"
      >
        {initials}
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Account options"
          className="absolute right-0 top-11 z-40 w-48 rounded-xl border border-[#edf0f4] bg-white p-1.5 shadow-xl"
        >
          {username && (
            <div className="mb-1 border-b border-[#f0f2f6] px-3 py-2">
              <p className="text-[10px] text-[#8e949e]">Signed in as</p>
              <p className="truncate text-xs font-semibold text-[#252a32]">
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
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[#4b525e] hover:bg-[#f6f7fb] focus-visible:bg-[#edf3ff] focus-visible:text-[#3e76ce] focus-visible:outline-none"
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
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-[#4b525e] hover:bg-[#f6f7fb] focus-visible:bg-[#edf3ff] focus-visible:text-[#3e76ce] focus-visible:outline-none"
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
              className="mt-1 border-t border-[#f0f2f6] pt-1"
            >
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#d6426d] hover:bg-[#fdf1f5] focus-visible:bg-[#fdf1f5] focus-visible:outline-none"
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
