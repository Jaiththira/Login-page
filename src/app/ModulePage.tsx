import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import ModuleDataView, {
  type ModuleRecord,
  type SeededModuleKey,
} from "./ModuleDataView";
import AccountMenu from "./users/AccountMenu";
import BackModuleButton from "./users/BackModuleButton";
import Sidebar, { ModuleIcon, type ModuleKey } from "./users/Sidebar";

type WorkspaceModuleKey = Exclude<
  ModuleKey,
  "adminUsers" | "adminProjects" | "preferences"
>;

const modules: Record<
  WorkspaceModuleKey,
  { title: string; description: string; detail: string; icon: WorkspaceModuleKey; href: string }
> = {
  dashboard: {
    title: "Dashboard",
    description: "Open your task manager",
    detail: "Manage tasks, priorities, and assignments in your workspace.",
    icon: "dashboard",
    href: "/dashboard",
  },
  modules: {
    title: "Modules",
    description: "Browse workspace modules",
    detail: "Choose a module to open and manage your workspace.",
    icon: "modules",
    href: "/modules",
  },
  calendar: {
    title: "Calendar",
    description: "Plan upcoming work",
    detail: "Keep task dates in view and return to the task board to manage assignments.",
    icon: "calendar",
    href: "/calendar",
  },
  task: {
    title: "Task",
    description: "View tasks and manage priorities",
    detail: "See task statuses, priorities, and assignments in the task overview.",
    icon: "task",
    href: "/",
  },
  leads: {
    title: "Leads",
    description: "Manage your prospective customers",
    detail: "The Leads workspace is ready for your team’s lead records and follow-ups.",
    icon: "leads",
    href: "/leads",
  },
  companies: {
    title: "Companies",
    description: "Keep company information organized",
    detail: "The Companies workspace is ready for your organization and account records.",
    icon: "companies",
    href: "/companies",
  },
  reports: {
    title: "Reports",
    description: "Review work and team progress",
    detail: "Task status and priority summaries are available in the task overview.",
    icon: "reports",
    href: "/reports",
  },
  analytics: {
    title: "Analytics",
    description: "Explore workspace performance",
    detail: "Task progress and priority insights are available in the task overview.",
    icon: "analytics",
    href: "/analytics",
  },
  notes: {
    title: "Notes",
    description: "Keep useful notes in one place",
    detail: "The Notes workspace is ready for your team’s notes.",
    icon: "notes",
    href: "/notes",
  },
  integrations: {
    title: "Integrations",
    description: "Connect your tools",
    detail: "The Integrations workspace is ready for connected services.",
    icon: "integrations",
    href: "/integrations",
  },
  inbox: {
    title: "Inbox",
    description: "Stay on top of updates",
    detail: "The Inbox workspace is ready for your team’s messages and updates.",
    icon: "inbox",
    href: "/inbox",
  },
  admin: {
    title: "Admin",
    description: "Manage users and task assignments",
    detail: "Assign tasks to users and update their progress and status.",
    icon: "admin",
    href: "/admin",
  },
};

type ModulePageProps = {
  module: string;
};

async function HeaderAccountMenu() {
  const user = await getSessionUser();
  return (
    <AccountMenu
      username={user?.username}
      logoutAction="/api/admin/logout"
      signInHref="/admin/login"
      showWorkspaceLinks={false}
    />
  );
}

const BADGE_STYLES: Record<string, string> = {
  new: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
  contacted: "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)]",
  qualified: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  won: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
  enterprise: "bg-[var(--badge-violet-bg)] text-[var(--badge-violet-text)]",
  growth: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
  startup: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  partner: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
  sprint: "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)]",
  performance: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
  security: "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
  finance: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  velocity: "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)]",
  productivity: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
  quality: "bg-[var(--badge-violet-bg)] text-[var(--badge-violet-text)]",
  engagement: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  meeting: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
  design: "bg-[var(--badge-violet-bg)] text-[var(--badge-violet-text)]",
  engineering: "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)]",
  process: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
  connected: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
  storage: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
  webhook: "bg-[var(--badge-violet-bg)] text-[var(--badge-violet-text)]",
  available: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  unread: "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
  mention: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
  alert: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  update: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
};

function isSeededModule(key: ModuleKey): key is SeededModuleKey {
  return (
    key === "leads" ||
    key === "companies" ||
    key === "reports" ||
    key === "analytics" ||
    key === "notes" ||
    key === "integrations" ||
    key === "inbox"
  );
}

function cap(val: string) {
  return val ? val[0].toUpperCase() + val.slice(1) : "";
}

async function fetchModuleRecords(moduleKey: SeededModuleKey): Promise<ModuleRecord[]> {
  try {
    const client = await clientPromise;
    const docs = await client
      .db()
      .collection(moduleKey)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return docs.map((doc) => {
      const id = doc._id.toString();
      if (moduleKey === "leads") {
        const status = String(doc.status ?? "new");
        return {
          id,
          title: String(doc.name ?? "Lead"),
          subtitle: String(doc.company ?? ""),
          filterKey: status,
          filterLabel: cap(status),
          badgeStyle: BADGE_STYLES[status] ?? "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
          primaryStat: String(doc.value ?? "$0"),
          secondaryStat: String(doc.source ?? "Direct"),
          metaLeft: String(doc.email ?? ""),
          metaRight: doc.lastContact ? `Last: ${String(doc.lastContact)}` : "",
        };
      }
      if (moduleKey === "companies") {
        const tier = String(doc.tier ?? "growth");
        return {
          id,
          title: String(doc.name ?? "Company"),
          subtitle: String(doc.industry ?? ""),
          filterKey: tier,
          filterLabel: cap(tier),
          badgeStyle: BADGE_STYLES[tier] ?? "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
          primaryStat: String(doc.revenue ?? "—"),
          secondaryStat: `${String(doc.employees ?? "0")} staff`,
          metaLeft: `Contact: ${String(doc.contact ?? "—")}`,
          metaRight: String(doc.location ?? ""),
        };
      }
      if (moduleKey === "reports") {
        const category = String(doc.category ?? "sprint");
        return {
          id,
          title: String(doc.title ?? "Report"),
          subtitle: String(doc.summary ?? ""),
          filterKey: category,
          filterLabel: cap(category),
          badgeStyle: BADGE_STYLES[category] ?? "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
          primaryStat: String(doc.metric ?? "—"),
          secondaryStat: String(doc.period ?? ""),
          metaLeft: `By ${String(doc.author ?? "team")}`,
          metaRight: "Published",
        };
      }
      if (moduleKey === "notes") {
        const category = String(doc.category ?? "meeting");
        return {
          id,
          title: String(doc.title ?? "Note"),
          subtitle: String(doc.summary ?? ""),
          filterKey: category,
          filterLabel: cap(category),
          badgeStyle: BADGE_STYLES[category] ?? "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
          primaryStat: cap(category),
          secondaryStat: String(doc.updatedAt ?? ""),
          metaLeft: `Author: ${String(doc.author ?? "team")}`,
          metaRight: "Shared Note",
        };
      }
      if (moduleKey === "integrations") {
        const category = String(doc.category ?? "available");
        return {
          id,
          title: String(doc.name ?? "Integration"),
          subtitle: String(doc.detail ?? ""),
          filterKey: category,
          filterLabel: String(doc.status ?? cap(category)),
          badgeStyle: BADGE_STYLES[category] ?? "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
          primaryStat: String(doc.provider ?? "Service"),
          secondaryStat: String(doc.syncRate ?? "Manual"),
          metaLeft: `Category: ${cap(category)}`,
          metaRight: String(doc.status ?? ""),
        };
      }
      if (moduleKey === "inbox") {
        const category = String(doc.category ?? "update");
        return {
          id,
          title: String(doc.title ?? "Message"),
          subtitle: String(doc.detail ?? ""),
          filterKey: category,
          filterLabel: cap(category),
          badgeStyle: BADGE_STYLES[category] ?? "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
          primaryStat: String(doc.sender ?? "System"),
          secondaryStat: String(doc.time ?? "Just now"),
          metaLeft: `From ${String(doc.sender ?? "System")}`,
          metaRight: cap(category),
        };
      }
      const category = String(doc.category ?? "velocity");
      return {
        id,
        title: String(doc.title ?? "Metric"),
        subtitle: String(doc.detail ?? ""),
        filterKey: category,
        filterLabel: cap(category),
        badgeStyle: BADGE_STYLES[category] ?? "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
        primaryStat: String(doc.value ?? "—"),
        secondaryStat: `Trend ${String(doc.trend ?? "0%")}`,
        metaLeft: `Target: ${String(doc.target ?? "—")}`,
        metaRight: "Live KPI",
      };
    });
  } catch {
    return [];
  }
}

export default async function ModulePage({ module }: ModulePageProps) {
  if (!Object.hasOwn(modules, module)) notFound();

  const sessionUser = await getSessionUser();
  if (!sessionUser) redirect("/login");
  if (!isAdminUser(sessionUser)) redirect("/dashboard");

  const moduleKey = module as WorkspaceModuleKey;
  const content = modules[moduleKey];
  const seededRecords = isSeededModule(moduleKey)
    ? await fetchModuleRecords(moduleKey)
    : null;

  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar
        activeModule={moduleKey}
        isAdmin
        navigationMode="admin"
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref="/admin" />
            <h1 className="text-base font-bold">{content.title}</h1>
          </div>
          <Suspense fallback={<div className="size-9 rounded-full bg-[var(--accent-soft)]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>
        {seededRecords !== null && isSeededModule(moduleKey) ? (
          <ModuleDataView moduleKey={moduleKey} records={seededRecords} />
        ) : moduleKey === "modules" ? (
          <section className="dashboard-content p-5 sm:p-7">
            <div className="mb-6">
              <h2 className="text-2xl font-bold tracking-tight">Workspace modules</h2>
              <p className="mt-2 text-sm text-[var(--text-body)]">
                Choose a module to open and manage your workspace.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {Object.entries(modules)
                .filter(
                  ([key]) =>
                    key !== "dashboard" &&
                    key !== "modules" &&
                    (key !== "admin" || sessionUser?.username === "admin"),
                )
                .map(([key, item]) => (
                  <Link
                    key={key}
                    href={item.href}
                    className="dashboard-card group rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-md"
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <span className="grid size-11 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                        <ModuleIcon module={item.icon} className="size-5" />
                      </span>
                      <span className="text-[var(--text-faint)] transition group-hover:translate-x-1 group-hover:text-[var(--accent)]">
                        →
                      </span>
                    </div>
                    <h3 className="font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-5 text-[var(--text-body)]">
                      {item.description}
                    </p>
                  </Link>
                ))}
            </div>
          </section>
        ) : (
          <section className="dashboard-content p-5 sm:p-7">
            <div className="mb-6">
              <h2 className="text-2xl font-bold tracking-tight">{content.title}</h2>
              <p className="mt-2 text-sm text-[var(--text-body)]">{content.description}</p>
            </div>
            <div className="max-w-3xl rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-6 sm:p-8">
              <span className="mb-5 grid size-12 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <ModuleIcon module={content.icon} className="size-6" />
              </span>
              <h3 className="text-lg font-semibold">{content.description}</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--text-body)]">
                {content.detail}
              </p>
              <Link
                href="/"
                className="theme-gradient-button mt-6 inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold text-white"
              >
                Open task overview
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
