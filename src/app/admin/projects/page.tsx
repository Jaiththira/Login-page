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
    <main className="flex min-h-screen bg-[#f5f7fb] text-[#202b3d]">
      <Sidebar
        activeModule="adminProjects"
        isAdmin
        navigationMode="admin"
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e8edf4] bg-white/95 px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref="/admin" />
            <h1 className="text-base font-bold">Projects Completed by Users</h1>
          </div>
          <Suspense fallback={<div className="size-9 rounded-full bg-[#edf3ff]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>

        <div className="space-y-5 p-5 sm:p-7">
          {databaseError && (
            <p
              role="alert"
              className="rounded-xl border border-[#f5d6dd] bg-[#fdf1f5] p-4 text-xs text-[#a93455]"
            >
              {databaseError}
            </p>
          )}
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e8edf4] bg-white p-4">
              <p className="text-[11px] font-medium text-[#8491a5]">
                Completed projects
              </p>
              <p className="mt-2 text-2xl font-semibold text-[#202b3d]">
                {totalCompleted}
              </p>
            </div>
            <div className="rounded-xl border border-[#e8edf4] bg-white p-4">
              <p className="text-[11px] font-medium text-[#8491a5]">
                Users with completed work
              </p>
              <p className="mt-2 text-2xl font-semibold text-[#202b3d]">
                {groups.length}
              </p>
            </div>
          </section>

          {groups.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#e5e9f0] bg-white p-8 text-center text-xs text-[#8e949e]">
              No completed projects found for registered users.
            </p>
          ) : (
            <div className="space-y-4">
              {groups.map((entry) => (
                <section
                  key={entry.id}
                  className="overflow-hidden rounded-xl border border-[#edf0f4] bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f2f6] p-4">
                    <div>
                      <h2 className="text-sm font-bold">{entry.name}</h2>
                      <p className="mt-1 text-[10px] text-[#8e949e]">
                        @{entry.username}
                        {entry.email ? ` · ${entry.email}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#e7f8f6] px-2.5 py-1 text-[10px] font-semibold text-[#1d9f94]">
                      {entry.projects.length} completed
                    </span>
                  </div>
                  <ul className="divide-y divide-[#f7f8fb]">
                    {entry.projects.map((project) => (
                      <li
                        key={project.id}
                        className="flex flex-wrap items-start justify-between gap-3 p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs font-semibold text-[#252a32]">
                            {project.title}
                          </h3>
                          {project.projectName && (
                            <p className="mt-1 text-[10px] font-semibold text-[#4e86e8]">
                              Project: {project.projectName}
                            </p>
                          )}
                          {project.description && (
                            <p className="mt-1 text-[10px] text-[#777d88]">
                              {project.description}
                            </p>
                          )}
                          <p className="mt-2 text-[10px] text-[#8e949e]">
                            Due {formatDateDMY(project.dueDate) || "—"} ·
                            Completed {formatDateDMY(project.completedAt) || "—"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-[10px]">
                          <span className="rounded-full bg-[#e7f8f6] px-2 py-1 font-semibold text-[#1d9f94]">
                            Completed · {project.progress}%
                          </span>
                          <span className="rounded-full bg-[#f0f2f6] px-2 py-1 font-semibold text-[#616773]">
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
