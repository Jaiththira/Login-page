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
import AccountMenu from "../../users/AccountMenu";
import BackModuleButton from "../../users/BackModuleButton";
import Sidebar from "../../users/Sidebar";
import AdminUsersPanel, {
  type AdminDirectoryUser,
  type AdminUserTask,
} from "../AdminUsersPanel";

export const metadata = { title: "Admin · Users" };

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

export default async function AdminUsersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!isAdminUser(user)) redirect("/dashboard");

  let users: AdminDirectoryUser[] = [];
  let tasks: AdminUserTask[] = [];
  let databaseError: string | null = null;

  try {
    const client = await clientPromise;
    users = (await getUserDirectory()).map((entry) => ({
      id: entry.id,
      username: entry.username,
      name: entry.name,
      email: entry.email,
      createdAt: entry.createdAt.toISOString(),
    }));

    if (users.length > 0) {
      const records = await client
        .db()
        .collection("tasks")
        .find({ assigneeId: { $in: users.map((entry) => entry.id) } })
        .sort({ updatedAt: -1, createdAt: -1 })
        .toArray();
      tasks = records.map((record) => {
        const status: TaskStatus = record.completed
          ? "completed"
          : normalizeTaskStatus(record.status, record.progress);
        return {
          id: record._id.toString(),
          assigneeId:
            typeof record.assigneeId === "string" ? record.assigneeId : "",
          title: String(record.title ?? "Untitled task"),
          description:
            typeof record.description === "string" ? record.description : "",
          status,
          priority: isTaskPriority(record.priority) ? record.priority : "low",
          progress: resolveTaskProgress(
            record.progress,
            status,
            Boolean(record.completed),
          ),
          dueDate: typeof record.dueDate === "string" ? record.dueDate : "",
          lastUpdated:
            record.updatedAt instanceof Date
              ? record.updatedAt.toISOString()
              : String(record.updatedAt ?? ""),
        };
      });
    }
  } catch (error) {
    console.error("Admin user data load failed:", error);
    databaseError =
      "User data could not be loaded. Please refresh to try again.";
  }

  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar
        activeModule="adminUsers"
        isAdmin
        navigationMode="admin"
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref="/admin" />
            <h1 className="text-base font-bold">User Management</h1>
          </div>
          <Suspense fallback={<div className="size-9 rounded-full bg-[var(--accent-soft)]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>
        <AdminUsersPanel
          users={users}
          tasks={tasks}
          databaseError={databaseError}
        />
      </div>
    </main>
  );
}
