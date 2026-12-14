import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { getUserDirectory } from "@/lib/users";
import SignInPage from "../SignInPage";
import AccountMenu from "../users/AccountMenu";
import BackModuleButton from "../users/BackModuleButton";
import Sidebar from "../users/Sidebar";
import {
  isTaskPriority,
  normalizeTaskStatus,
  resolveTaskProgress,
} from "@/lib/task-scoring";
import type { TaskStatus } from "@/lib/task-scoring";
import AllTasksView from "./AllTasksView";

async function HeaderAccountMenu() {
  const user = await getSessionUser();
  return <AccountMenu username={user?.username} showWorkspaceLinks={false} />;
}

export const metadata = { title: "Task Overview" };

export default async function TaskOverviewPage() {
  const user = await getSessionUser();
  if (!user) return <SignInPage />;
  const isAdmin = isAdminUser(user);
  if (isAdmin) redirect("/admin");

  type OverviewTask = {
    id: string;
    title: string;
    description: string;
    projectName: string;
    status: TaskStatus;
    priority: "high" | "medium" | "low";
    progress: number;
    dueDate: string;
    scheduledDate: string;
    assigneeUsername: string;
    assignedByUsername: string;
    assigneeId: string;
    creatorId: string;
  };

  let tasks: OverviewTask[] = [];
  let accounts: { id: string; username: string }[] = [];

  try {
    const client = await clientPromise;
    const [records, userDirectory] = await Promise.all([
      client
        .db()
        .collection("tasks")
        .find(isAdmin ? {} : { assigneeId: user.id })
        .sort({ createdAt: -1 })
        .toArray(),
      getUserDirectory(),
    ]);

    accounts = isAdmin
      ? userDirectory.map(({ id, username }) => ({ id, username }))
      : [{ id: user.id, username: user.username }];
    const usernameById = new Map(accounts.map((u) => [u.id, u.username]));

    tasks = records.map((r) => {
      const taskStatus: TaskStatus = r.completed ? "completed" : normalizeTaskStatus(r.status, r.progress);
      return {
        id: r._id.toString(),
        title: String(r.title),
        description: typeof r.description === "string" ? r.description : "",
        projectName: typeof r.projectName === "string" ? r.projectName : "",
        status: taskStatus,
        priority: isTaskPriority(r.priority) ? r.priority : "low",
        progress: resolveTaskProgress(r.progress, taskStatus, Boolean(r.completed)),
        dueDate: typeof r.dueDate === "string" ? r.dueDate : "",
        scheduledDate: (() => {
          if (!r.createdAt) return "";
          const d = new Date(r.createdAt);
          return Number.isNaN(d.getTime())
            ? ""
            : d.toISOString().slice(0, 10);
        })(),
        assigneeUsername:
          typeof r.assigneeUsername === "string" ? r.assigneeUsername : "",
        assignedByUsername:
          typeof r.userId === "string" ? (usernameById.get(r.userId) ?? "") : "",
        assigneeId: typeof r.assigneeId === "string" ? r.assigneeId : "",
        creatorId: typeof r.userId === "string" ? r.userId : "",
      };
    });
  } catch {
    // DB error handled silently
  }

  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar activeModule="task" isAdmin={isAdmin} navigationMode="user" />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref="/dashboard" />
            <h1 className="text-base font-bold text-[var(--text-heading)]">All Tasks — Overview</h1>
          </div>
          <Suspense fallback={<div className="size-9 rounded-full bg-[var(--accent-soft)]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>
        <AllTasksView
          tasks={tasks}
          accounts={accounts}
          currentUserId={user.id}
          isAdmin={isAdmin}
        />
      </div>
    </main>
  );
}
