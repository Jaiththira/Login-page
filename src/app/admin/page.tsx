import { Suspense } from "react";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { getUserDirectory } from "@/lib/users";
import {
  isTaskPriority,
  normalizeTaskStatus,
  resolveTaskProgress,
} from "@/lib/task-scoring";
import type { TaskStatus } from "@/lib/task-scoring";
import SignInPage from "../SignInPage";
import AccountMenu from "../users/AccountMenu";
import BackModuleButton from "../users/BackModuleButton";
import Sidebar from "../users/Sidebar";
import AdminPanel, { type AdminTask } from "./AdminPanel";

export const metadata = { title: "Admin" };

async function HeaderAccountMenu() {
  const user = await getSessionUser();
  return <AccountMenu username={user?.username} />;
}

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) return <SignInPage />;

  const isAdmin = isAdminUser(user);

  let users: { id: string; username: string; name: string; email: string }[] = [];
  let tasks: AdminTask[] = [];

  if (isAdmin) {
    try {
      const client = await clientPromise;
      const [directory, records] = await Promise.all([
        getUserDirectory(),
        client
          .db()
          .collection("tasks")
          .find({})
          .sort({ createdAt: -1 })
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
    } catch {
      // DB error — render empty state
    }
  }

  return (
    <main className="flex min-h-screen bg-[#f5f7fb] text-[#202b3d]">
      <Sidebar activeModule="admin" isAdmin={isAdmin} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e8edf4] bg-white/95 px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref="/dashboard" />
            <h1 className="text-base font-bold">Admin</h1>
          </div>
          <Suspense fallback={<div className="size-9 rounded-full bg-[#edf3ff]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>
        {isAdmin ? (
          <AdminPanel users={users} initialTasks={tasks} />
        ) : (
          <section className="p-5 sm:p-7">
            <div className="max-w-md rounded-xl border border-[#fdeaf0] bg-[#fdf1f5] p-6 text-center">
              <p className="text-sm font-semibold text-[#d6426d]">
                Admin access required
              </p>
              <p className="mt-1 text-xs text-[#a15a70]">
                This module is only available to the admin account.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
