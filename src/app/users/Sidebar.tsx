"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type TaskStatus = "pending" | "scheduled" | "in-progress" | "review" | "completed";
export type ModuleKey =
  | "dashboard"
  | "modules"
  | "calendar"
  | "task"
  | "leads"
  | "companies"
  | "reports"
  | "analytics"
  | "notes"
  | "integrations"
  | "inbox"
  | "preferences"
  | "admin"
  | "adminUsers"
  | "adminProjects";

export type ModuleDefinition = {
  key: ModuleKey;
  label: string;
  href: string;
  description: string;
};

type SidebarProps = {
  activeModule: ModuleKey;
  activeStatus?: TaskStatus;
  isAdmin?: boolean;
  navigationMode?: "workspace" | "admin" | "user";
};

export const mainModules: ModuleDefinition[] = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard", description: "Overall workspace summary & progress" },
  { key: "calendar",  label: "Calendar",  href: "/calendar",  description: "Plan upcoming task schedules" },
  { key: "task",      label: "Task",      href: "/task-overview", description: "Overall view & task submodules" },
  { key: "leads",     label: "Leads",     href: "/leads",     description: "Track prospective customers" },
  { key: "companies", label: "Companies", href: "/companies", description: "Organize company accounts" },
  { key: "reports",   label: "Reports",   href: "/reports",   description: "Review team work summaries" },
  { key: "analytics", label: "Analytics", href: "/analytics", description: "Explore performance insights" },
];

export const otherModules: ModuleDefinition[] = [
  { key: "notes",        label: "Notes",        href: "/notes",        description: "Keep shared team notes" },
  { key: "integrations", label: "Integrations", href: "/integrations", description: "Connect external services" },
  { key: "inbox",        label: "Inbox",        href: "/inbox",        description: "Stay updated on activity" },
];

const statuses: { value: TaskStatus; label: string }[] = [
  { value: "pending",     label: "Pending" },
  { value: "in-progress", label: "In Progress" },
  { value: "completed",   label: "Completed" },
];

export function TaskStatusIcon({ status, className = "size-3.5 shrink-0" }: { status: TaskStatus; className?: string }) {
  const paths: Record<TaskStatus, string> = {
    pending:      "M12 6v6l4 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
    scheduled:    "M12 6v6l4 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
    "in-progress":"M13 2 4 14h7l-1 8 9-12h-7l1-8z",
    review:       "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    completed:    "M20 6 9 17l-5-5",
  };
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[status]} />
    </svg>
  );
}

export function ModuleIcon({ module, className = "size-4 shrink-0" }: { module: ModuleKey; className?: string }) {
  const paths: Record<ModuleKey, string> = {
    dashboard:    "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    modules:      "m12 3 9 5-9 5-9-5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5",
    calendar:     "M5 4h14a2 2 0 0 1 2 2v15H3V6a2 2 0 0 1 2-2z M16 2v4 M8 2v4 M3 10h18 M8 14h2 M14 14h2 M8 18h2",
    task:         "M5 3h14v18H5z M8 8l2 2 4-4 M8 15h8",
    leads:        "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M16 3.1a4 4 0 0 1 0 7.8 M22 21v-2a4 4 0 0 0-3-3.9",
    companies:    "M3 21h18 M5 21V5h9v16 M14 9h5v12 M8 8h3 M8 12h3 M8 16h3 M17 13h.1 M17 17h.1",
    reports:      "M6 2h9l5 5v15H6z M14 2v6h6 M9 13h8 M9 17h8 M9 9h2",
    analytics:    "M3 3v18h18 M7 14v3 M12 10v7 M17 5v12",
    notes:        "M4 20h4L20 8a2.1 2.1 0 0 0-4-4L4 16v4z M14.5 5.5l4 4",
    integrations: "M8 12h8 M12 8v8 M5 5h4v4H5z M15 5h4v4h-4z M5 15h4v4H5z M15 15h4v4h-4z",
    inbox:        "M4 4h16v16H4z M4 13h5l2 3h2l2-3h5",
    preferences:  "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.9.3l-.1.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.5-1h-.2a1.7 1.7 0 0 0-1.5 1l-.1.2H6.2l-.1-.2a1.7 1.7 0 0 0-1.5-1h-.2l-1.6-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9l-.1-.2v-3.2l.2-.1a1.7 1.7 0 0 0 1-1.5v-.2a1.7 1.7 0 0 0-1-1.5l-.2-.1 1.6-2.8.2.1a1.7 1.7 0 0 0 1.9-.3l.1-.1h3.2l.1.2a1.7 1.7 0 0 0 1.5 1h.2a1.7 1.7 0 0 0 1.5-1l.1-.2h3.2l.1.2a1.7 1.7 0 0 0 1.5 1h.2l1.6 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9l.1.2v3.2l-.2.1a1.7 1.7 0 0 0-1 1.5v.2a1.7 1.7 0 0 0 1 1.5z",
    admin:        "M12 2 4 5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V5l-8-3z M9 12l2 2 4-4",
    adminUsers:   "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M16 11a4 4 0 1 0 0-8 M18 14a4 4 0 0 1 4 4v3",
    adminProjects:"M3 3v18h18 M7 14l4-4 4 3 6-7 M16 6h5v5",
  };
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[module]} />
    </svg>
  );
}

function SidebarToggleIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="size-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M9 3v18" />
      {collapsed ? <path d="m14 9 3 3-3 3" /> : <path d="m16 9-3 3 3 3" />}
    </svg>
  );
}

function NavContent({
  activeModule,
  activeStatus,
  isAdmin = false,
  navigationMode = "workspace",
  collapsed = false,
  onExpand,
  onNavigate,
}: SidebarProps & {
  collapsed?: boolean;
  onExpand?: () => void;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const [taskDropdownOpen, setTaskDropdownOpen] = useState(
    activeModule === "task" || pathname === "/",
  );

  if (navigationMode === "admin") {
    const links = [
      { moduleKey: "dashboard" as const, label: "Dashboard", href: "/admin" },
      { moduleKey: "adminUsers" as const, label: "Users", href: "/admin/users" },
      { moduleKey: "calendar" as const, label: "Calendar", href: "/calendar" },
    ];
    const dataLinks = [
      { moduleKey: "companies" as const, label: "Companies", href: "/companies" },
      {
        moduleKey: "adminProjects" as const,
        label: "Projects Completed by Users",
        href: "/admin/projects",
      },
    ];

    return (
      <nav className="space-y-0.5 text-[13px] text-[var(--text-secondary)]" aria-label="Main navigation">
        {!collapsed && (
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Main menu
          </p>
        )}
        {links.map(({ moduleKey, label, href }) => {
          const active = activeModule === moduleKey;
          return (
            <Link
              key={moduleKey}
              href={href}
              title={collapsed ? label : undefined}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
                active
                  ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
              }`}
            >
              <ModuleIcon module={moduleKey} />
              {!collapsed && <span className="flex-1">{label}</span>}
            </Link>
          );
        })}
        <div>
          <button
            type="button"
            title={collapsed ? "Tasks" : undefined}
            aria-expanded={taskDropdownOpen}
            onClick={() => {
              if (collapsed && onExpand) {
                onExpand();
                setTaskDropdownOpen(true);
              } else {
                setTaskDropdownOpen((open) => !open);
              }
            }}
            className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 text-left transition-colors ${
              activeModule === "task"
                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            }`}
          >
            <ModuleIcon module="task" />
            {!collapsed && (
              <>
                <span className="flex-1">Tasks</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className={`size-4 text-[var(--text-muted)] transition-transform duration-150 ${
                    taskDropdownOpen ? "rotate-180" : ""
                  }`}
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </>
            )}
          </button>
          {!collapsed && taskDropdownOpen && (
            <div className="ml-6 mt-0.5 space-y-0.5 border-l border-[var(--border-subtle)] pl-3">
              {[
                { label: "Assigned Tasks", view: "assigned", status: undefined },
                { label: "Progress", view: "progress", status: "in-progress" as const },
                { label: "Completed", view: "completed", status: "completed" as const },
              ].map(({ label, view, status }) => {
                const active =
                  activeModule === "task" &&
                  (status ? activeStatus === status : !activeStatus);
                return (
                  <Link
                    key={view}
                    href={`/admin?view=${view}`}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-md py-1.5 pl-2 pr-3 text-xs transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
                    }`}
                  >
                    {status && <TaskStatusIcon status={status} className="size-3.5 shrink-0" />}
                    {label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        {dataLinks.map(({ moduleKey, label, href }) => (
          <Link
            key={moduleKey}
            href={href}
            title={collapsed ? label : undefined}
            onClick={onNavigate}
            aria-current={activeModule === moduleKey ? "page" : undefined}
            className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
              activeModule === moduleKey
                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            }`}
          >
            <ModuleIcon module={moduleKey} />
            {!collapsed && <span className="flex-1">{label}</span>}
          </Link>
        ))}
      </nav>
    );
  }

  if (navigationMode === "user") {
    const dashboardActive = activeModule === "dashboard";
    const calendarActive = activeModule === "calendar";
    return (
      <nav className="space-y-0.5 text-[13px] text-[var(--text-secondary)]" aria-label="Main navigation">
        {!collapsed && (
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Main menu
          </p>
        )}
        <Link
          href="/dashboard"
          title={collapsed ? "Dashboard" : undefined}
          onClick={onNavigate}
          aria-current={dashboardActive ? "page" : undefined}
          className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
            dashboardActive
              ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
          }`}
        >
          <ModuleIcon module="dashboard" />
          {!collapsed && <span className="flex-1">Dashboard</span>}
        </Link>
        <Link
          href="/calendar"
          title={collapsed ? "Calendar" : undefined}
          onClick={onNavigate}
          aria-current={calendarActive ? "page" : undefined}
          className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
            calendarActive
              ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
          }`}
        >
          <ModuleIcon module="calendar" />
          {!collapsed && <span className="flex-1">Calendar</span>}
        </Link>
        <Link
          href="/users/preferences"
          title={collapsed ? "Preferences" : undefined}
          onClick={onNavigate}
          aria-current={activeModule === "preferences" ? "page" : undefined}
          className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
            activeModule === "preferences"
              ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
          }`}
        >
          <ModuleIcon module="preferences" />
          {!collapsed && <span className="flex-1">Preferences</span>}
        </Link>
        <div>
          <button
            type="button"
            title={collapsed ? "Tasks" : undefined}
            aria-expanded={taskDropdownOpen}
            onClick={() => {
              if (collapsed && onExpand) {
                onExpand();
                setTaskDropdownOpen(true);
              } else {
                setTaskDropdownOpen((open) => !open);
              }
            }}
            className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 text-left transition-colors ${
              activeModule === "task"
                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            }`}
          >
            <ModuleIcon module="task" />
            {!collapsed && (
              <>
                <span className="flex-1">Tasks</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className={`size-4 text-[var(--text-muted)] transition-transform duration-150 ${
                    taskDropdownOpen ? "rotate-180" : ""
                  }`}
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </>
            )}
          </button>
          {!collapsed && taskDropdownOpen && (
            <div className="ml-6 mt-0.5 space-y-0.5 border-l border-[var(--border-subtle)] pl-3">
              {[
                { label: "Assigned Tasks", href: "/", status: undefined },
                { label: "Pending", href: "/?status=pending", status: "pending" as const },
                { label: "In Progress", href: "/?status=in-progress", status: "in-progress" as const },
                { label: "Completed", href: "/?status=completed", status: "completed" as const },
              ].map(({ label, href, status }) => {
                const active =
                  activeModule === "task" &&
                  (status ? activeStatus === status : !activeStatus);
                return (
                  <Link
                    key={label}
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-md py-1.5 pl-2 pr-3 text-xs transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
                    }`}
                  >
                    {status ? (
                      <TaskStatusIcon
                        status={status}
                        className={`size-3.5 shrink-0 ${active ? "text-[var(--accent-strong)]" : "text-[var(--text-faint)]"}`}
                      />
                    ) : (
                      <ModuleIcon
                        module="modules"
                        className="size-3.5 shrink-0 text-[var(--text-muted)]"
                      />
                    )}
                    {label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </nav>
    );
  }

  return (
    <nav className="space-y-0.5 text-[13px] text-[var(--text-secondary)]" aria-label="Main navigation">
      {!collapsed && (
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
          Main menu
        </p>
      )}

      {mainModules.map(({ key, label, href }) => {
        if (key === "task") {
          return (
            <div key={key}>
              <button
                type="button"
                title={collapsed ? label : undefined}
                aria-expanded={taskDropdownOpen}
                onClick={() => {
                  if (collapsed && onExpand) {
                    onExpand();
                    setTaskDropdownOpen(true);
                  } else {
                    setTaskDropdownOpen((open) => !open);
                  }
                }}
                className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 text-left transition-colors ${
                  activeModule === key
                    ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
                }`}
              >
                <ModuleIcon module={key} />
                {!collapsed && (
                  <>
                    <span className="flex-1">{label}</span>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className={`size-4 text-[var(--text-muted)] transition-transform duration-150 ${
                        taskDropdownOpen ? "rotate-180" : ""
                      }`}
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </>
                )}
              </button>

              {!collapsed && taskDropdownOpen && (
                <div className="ml-6 mt-0.5 space-y-0.5 border-l border-[var(--border-subtle)] pl-3">
                  <Link
                    href="/task-overview"
                    onClick={onNavigate}
                    aria-current={pathname === "/task-overview" ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-md py-1.5 pl-2 pr-3 text-xs transition-colors ${
                      pathname === "/task-overview"
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
                    }`}
                  >
                    <ModuleIcon
                      module="modules"
                      className={`size-3.5 shrink-0 ${pathname === "/task-overview" ? "text-[var(--accent-strong)]" : "text-[var(--text-muted)]"}`}
                    />
                    Overall Tasks
                  </Link>
                  {statuses.map(({ value, label: sLabel }) => (
                    <Link
                      key={value}
                      href={`/?status=${value}`}
                      onClick={onNavigate}
                      aria-current={activeStatus === value ? "page" : undefined}
                      className={`flex items-center gap-2.5 rounded-md py-1.5 pl-2 pr-3 text-xs transition-colors ${
                        activeStatus === value
                          ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
                      }`}
                    >
                      <TaskStatusIcon
                        status={value}
                        className={`size-3.5 shrink-0 ${activeStatus === value ? "text-[var(--accent-strong)]" : "text-[var(--text-faint)]"}`}
                      />
                      {sLabel}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        }

        return (
          <Link
            key={key}
            href={href}
            title={collapsed ? label : undefined}
            onClick={onNavigate}
            aria-current={activeModule === key ? "page" : undefined}
            className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
              activeModule === key
                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            }`}
          >
            <ModuleIcon module={key} />
            {!collapsed && <span className="flex-1">{label}</span>}
          </Link>
        );
      })}

      <div className="pt-4">
        {!collapsed && (
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-faint)]">
            Others
          </p>
        )}
        {otherModules.map(({ key, label, href }) => (
          <Link
            key={key}
            href={href}
            title={collapsed ? label : undefined}
            onClick={onNavigate}
            aria-current={activeModule === key ? "page" : undefined}
            className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
              activeModule === key
                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            }`}
          >
            <ModuleIcon module={key} />
            {!collapsed && label}
          </Link>
        ))}
        {isAdmin && (
          <Link
            href="/admin"
            title={collapsed ? "Admin" : undefined}
            onClick={onNavigate}
            aria-current={activeModule === "admin" ? "page" : undefined}
            className={`flex w-full items-center ${collapsed ? "justify-center px-2" : "gap-3 px-3"} rounded-lg py-2.5 transition-colors ${
              activeModule === "admin"
                ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            }`}
          >
            <ModuleIcon module="admin" />
            {!collapsed && "Admin"}
          </Link>
        )}
      </div>
    </nav>
  );
}

function Logo({
  collapsed = false,
  onClick,
}: {
  collapsed?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-2.5 px-1">
      <span className="theme-gradient-button grid size-9 shrink-0 place-items-center rounded-xl text-white shadow-[0_4px_12px_rgba(139,92,246,0.25)]">
        <span className="text-[15px] font-black leading-none">F</span>
      </span>
      {!collapsed && (
        <span className="text-[18px] font-bold tracking-tight text-[var(--text-heading)]">Forma</span>
      )}
    </Link>
  );
}

export default function Sidebar({
  activeModule,
  activeStatus,
  isAdmin,
  navigationMode,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Close on ESC key
  useEffect(() => {
    if (!mobileOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileOpen(false); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [mobileOpen]);

  // Lock body scroll when open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const close = () => setMobileOpen(false);

  return (
    <>
      {/* ── Desktop sidebar (sticky with collapse toggle) ── */}
      <aside
        className={`sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-card-solid)] py-5 transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[72px] px-2.5" : "w-[220px] px-4"
        }`}
      >
        <div className={`mb-7 flex items-center ${collapsed ? "flex-col gap-3" : "justify-between"}`}>
          <Logo collapsed={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand main menu" : "Collapse main menu"}
            title={collapsed ? "Expand main menu" : "Collapse main menu"}
            suppressHydrationWarning
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-body)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
          >
            <SidebarToggleIcon collapsed={collapsed} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <NavContent
            key={`${navigationMode}-${activeModule}`}
            activeModule={activeModule}
            activeStatus={activeStatus}
            isAdmin={isAdmin}
            navigationMode={navigationMode}
            collapsed={collapsed}
            onExpand={() => setCollapsed(false)}
            onNavigate={() => {}}
          />
        </div>
      </aside>

      {/* ── Mobile hamburger button ── */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open main menu"
        aria-expanded={mobileOpen}
        aria-haspopup="dialog"
        className="fixed left-4 top-4 z-40 grid size-10 place-items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-solid)] text-[var(--text-secondary)] shadow-sm transition hover:bg-[var(--bg-hover)] lg:hidden"
      >
        <svg viewBox="0 0 20 20" fill="currentColor" className="size-5" aria-hidden="true">
          <path fillRule="evenodd" d="M2 5h16a1 1 0 0 1 0 2H2a1 1 0 1 1 0-2zm0 4h16a1 1 0 0 1 0 2H2a1 1 0 1 1 0-2zm0 4h16a1 1 0 0 1 0 2H2a1 1 0 1 1 0-2z" clipRule="evenodd" />
        </svg>
      </button>

      {/* ── Mobile drawer overlay ── */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Main navigation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <button
            type="button"
            aria-label="Close menu"
            onClick={close}
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          <aside className="relative z-10 flex h-full w-72 flex-col bg-[var(--bg-card-solid)] px-4 py-5 shadow-2xl">
            <div className="mb-7 flex items-center justify-between">
              <Logo onClick={close} />
              <button
                type="button"
                onClick={close}
                aria-label="Close menu"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-[var(--text-body)] hover:bg-[var(--bg-hover)]"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="size-5" aria-hidden="true">
                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22z" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <NavContent
                key={`${navigationMode}-${activeModule}`}
                activeModule={activeModule}
                activeStatus={activeStatus}
                isAdmin={isAdmin}
                navigationMode={navigationMode}
                onNavigate={close}
              />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
