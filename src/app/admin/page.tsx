import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { getUserDirectory } from "@/lib/users";
import {
  isTaskPriority,
  normalizeTaskStatus,
  resolveTaskProgress,
} from "@/lib/task-scoring";
import type { TaskStatus } from "@/lib/task-scoring";
import AccountMenu from "../users/AccountMenu";
import BackModuleButton from "../users/BackModuleButton";
import Sidebar from "../users/Sidebar";
import AdminHeaderTools from "./AdminHeaderTools";
import AdminPanel, { type AdminTask } from "./AdminPanel";

export const metadata = { title: "Admin" };

type AdminPageProps = {
  searchParams: Promise<{ view?: string; search?: string }>;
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

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const { view, search } = await searchParams;
  const searchQuery = typeof search === "string" ? search.trim().slice(0, 100) : "";
  const taskView =
    view === "assigned" || view === "progress" || view === "completed"
      ? view
      : null;
  const initialStatusFilter =
    taskView === "progress"
      ? "in-progress"
      : taskView === "completed"
        ? "completed"
        : "all";

  const user = await getSessionUser();
  if (!user) redirect("/admin/login");

  const isAdmin = isAdminUser(user);
  if (!isAdmin) redirect("/dashboard");

  let users: { id: string; username: string; name: string; email: string }[] = [];
  let tasks: AdminTask[] = [];
  let databaseError: string | null = null;

  try {
    const client = await clientPromise;
    const [directory, records] = await Promise.all([
      getUserDirectory(),
      client
        .db()
        .collection("tasks")
        .find({})
        .sort({ createdAt: -1 })
        .maxTimeMS(10_000)
        .toArray(),
    ]);

    users = directory.map(({ id, username, name, email }) => ({ id, username, name, email }));

    tasks = records.map((task) => {
      const taskStatus: TaskStatus = task.completed ? "completed" : normalizeTaskStatus(task.status, task.progress);
      return {
        id: task._id.toString(),
        title: String(task.title),
        description:
          typeof task.description === "string" ? task.description : "",
        projectName: typeof task.projectName === "string" ? task.projectName : "",
        status: taskStatus,
        priority: isTaskPriority(task.priority) ? task.priority : "low",
        progress: resolveTaskProgress(
          task.progress,
          taskStatus,
          Boolean(task.completed),
        ),
        dueDate: typeof task.dueDate === "string" ? task.dueDate : "",
        startDate: typeof task.startDate === "string" ? task.startDate : "",
        assignedAt: task.assignedAt instanceof Date ? task.assignedAt.toISOString() : String(task.assignedAt ?? task.createdAt ?? ""),
        lastUpdated: task.updatedAt instanceof Date ? task.updatedAt.toISOString() : String(task.updatedAt ?? ""),
        assigneeId:
          typeof task.assigneeId === "string" ? task.assigneeId : "",
        assigneeUsername:
          typeof task.assigneeUsername === "string"
            ? task.assigneeUsername
            : "",
        assigneeName: typeof task.assigneeName === "string" ? task.assigneeName : (typeof task.assigneeUsername === "string" ? task.assigneeUsername : ""),
        assigneeEmail: typeof task.assigneeEmail === "string" ? task.assigneeEmail : "",
      };
    });
  } catch (error) {
    console.error("Admin dashboard data load failed:", error);
    databaseError = "Workspace data could not be loaded. Please refresh to try again.";
  }

  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar
        activeModule={taskView ? "task" : "dashboard"}
        activeStatus={
          taskView === "progress"
            ? "in-progress"
            : taskView === "completed"
              ? "completed"
              : undefined
        }
        isAdmin={isAdmin}
        navigationMode="admin"
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex min-h-[68px] flex-wrap items-center justify-between gap-3 border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 py-3 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref="/admin" />
            <h1 className="text-base font-bold text-[var(--text-heading)]">
              {taskView === "assigned"
                ? "Assigned Tasks"
                : taskView === "progress"
                  ? "Progress"
                  : taskView === "completed"
                    ? "Completed Tasks"
                    : "Admin Dashboard"}
            </h1>
          </div>
          <AdminHeaderTools searchQuery={searchQuery} taskView={taskView} />
          <Suspense fallback={<div className="size-9 rounded-full bg-[var(--accent-soft)]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>
        {isAdmin ? (
          <AdminPanel
            key={taskView ?? "dashboard"}
            users={users}
            initialTasks={tasks}
            searchQuery={searchQuery}
            databaseError={databaseError}
            initialStatusFilter={initialStatusFilter}
            taskView={taskView}
          />
        ) : (
          <section className="dashboard-content p-5 sm:p-7">
            <div className="max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--badge-danger-bg)] p-6 text-center">
              <p className="text-sm font-semibold text-[var(--badge-danger-text)]">
                Admin access required
              </p>
              <p className="mt-1 text-xs text-[var(--text-body)]">
                This module is only available to the admin account.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
