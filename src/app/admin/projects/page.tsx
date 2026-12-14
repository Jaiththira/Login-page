import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { getUserDirectory } from "@/lib/users";
import {
  formatDateDMY,
  isTaskPriority,
  normalizeTaskStatus,
  resolveTaskProgress,
} from "@/lib/task-scoring";
import AccountMenu from "../../users/AccountMenu";
import BackModuleButton from "../../users/BackModuleButton";
import Sidebar from "../../users/Sidebar";

type CompletedProject = {
  id: string;
  title: string;
  description: string;
  projectName: string;
  priority: "high" | "medium" | "low";
  progress: number;
  dueDate: string;
  completedAt: string;
};

type CompletedProjectsUser = {
  id: string;
  username: string;
  name: string;
  email: string;
  projects: CompletedProject[];
};

export const metadata = { title: "Projects Completed by Users" };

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

function toIsoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  return "";
}

export default async function AdminCompletedProjectsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!isAdminUser(user)) redirect("/dashboard");

  let groups: CompletedProjectsUser[] = [];
  let databaseError: string | null = null;

  try {
    const client = await clientPromise;
    const directory = await getUserDirectory();
    const userIds = directory.map((entry) => entry.id);
    if (userIds.length > 0) {
      const records = await client
        .db()
        .collection("tasks")
        .find({
          assigneeId: { $in: userIds },
          $or: [{ completed: true }, { status: "completed" }],
        })
        .sort({ completedAt: -1, updatedAt: -1 })
        .toArray();
      const usersById = new Map<string, CompletedProjectsUser>(
        directory.map((entry) => [
          entry.id,
          {
            id: entry.id,
            username: entry.username,
            name: entry.name,
            email: entry.email,
            projects: [],
          },
        ]),
      );

      for (const record of records) {
        const status = record.completed
          ? "completed"
          : normalizeTaskStatus(record.status, record.progress);
        if (status !== "completed" || typeof record.assigneeId !== "string") {
          continue;
        }
        const assignedUser = usersById.get(record.assigneeId);
        if (!assignedUser) continue;

        assignedUser.projects.push({
          id: record._id.toString(),
          title: String(record.title ?? "Untitled project"),
          description:
            typeof record.description === "string" ? record.description : "",
          projectName: typeof record.projectName === "string" ? record.projectName : "",
          priority: isTaskPriority(record.priority) ? record.priority : "low",
          progress: resolveTaskProgress(record.progress, status, true),
          dueDate: typeof record.dueDate === "string" ? record.dueDate : "",
          completedAt: toIsoDate(record.completedAt ?? record.updatedAt),
        });
      }

      groups = [...usersById.values()].filter((entry) => entry.projects.length);
    }
  } catch (error) {
    console.error("Completed projects data load failed:", error);
    databaseError =
      "Completed project data could not be loaded. Please refresh to try again.";
  }

  const totalCompleted = groups.reduce(
    (total, entry) => total + entry.projects.length,
    0,
  );

  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar
        activeModule="adminProjects"
        isAdmin
        navigationMode="admin"
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref="/admin" />
            <h1 className="text-base font-bold">Projects Completed by Users</h1>
          </div>
          <Suspense fallback={<div className="size-9 rounded-full bg-[var(--accent-soft)]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>

        <div className="dashboard-content space-y-5 p-4 sm:p-6 lg:p-7">
          {databaseError && (
            <p
              role="alert"
              className="rounded-xl border border-[var(--badge-danger-bg)] bg-[var(--badge-danger-bg)] p-4 text-xs text-[var(--badge-danger-text)]"
            >
              {databaseError}
            </p>
          )}
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="dashboard-card dashboard-stat-card rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Completed projects
              </p>
              <p className="mt-2 text-2xl font-semibold text-[var(--text-heading)]">
                {totalCompleted}
              </p>
            </div>
            <div className="dashboard-card dashboard-stat-card rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">
                Users with completed work
              </p>
              <p className="mt-2 text-2xl font-semibold text-[var(--text-heading)]">
                {groups.length}
              </p>
            </div>
          </section>

          {groups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-card)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-muted)]">
              No completed projects found for registered users.
            </p>
          ) : (
            <div className="space-y-4">
              {groups.map((entry) => (
                <section
                  key={entry.id}
                  className="dashboard-card overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-divider)] p-4">
                    <div>
                      <h2 className="text-sm font-bold">{entry.name}</h2>
                      <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                        @{entry.username}
                        {entry.email ? ` · ${entry.email}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-[var(--badge-success-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--badge-success-text)]">
                      {entry.projects.length} completed
                    </span>
                  </div>
                  <ul className="divide-y divide-[var(--border-divider)]">
                    {entry.projects.map((project) => (
                      <li
                        key={project.id}
                        className="flex flex-wrap items-start justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs font-semibold text-[var(--text-heading)]">
                            {project.title}
                          </h3>
                          {project.projectName && (
                            <p className="mt-1 text-[10px] font-semibold text-[var(--accent)]">
                              Project: {project.projectName}
                            </p>
                          )}
                          {project.description && (
                            <p className="mt-1 text-[10px] text-[var(--text-body)]">
                              {project.description}
                            </p>
                          )}
                          <p className="mt-2 text-[10px] text-[var(--text-muted)]">
                            Due {formatDateDMY(project.dueDate) || "—"} ·
                            Completed {formatDateDMY(project.completedAt) || "—"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-[10px]">
                          <span className="rounded-full bg-[var(--badge-success-bg)] px-2 py-1 font-semibold text-[var(--badge-success-text)]">
                            Completed · {project.progress}%
                          </span>
                          <span className="rounded-full bg-[var(--badge-neutral-bg)] px-2 py-1 font-semibold text-[var(--badge-neutral-text)]">
                            {project.priority}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
