import { Suspense } from "react";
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
import CalendarView from "./CalendarView";

async function HeaderAccountMenu() {
  const user = await getSessionUser();
  const isAdmin = isAdminUser(user);
  return (
    <AccountMenu
      username={user?.username}
      logoutAction={isAdmin ? "/api/admin/logout" : "/api/logout"}
      signInHref={isAdmin ? "/admin/login" : "/login"}
      showWorkspaceLinks={!isAdmin}
    />
  );
}

export const metadata = { title: "Calendar" };

function toIsoDate(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const d = new Date(value as string | number | Date);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

export default async function CalendarPage() {
  const user = await getSessionUser();
  if (!user) return <SignInPage />;
  const isAdmin = isAdminUser(user);

  type CalendarTask = {
    id: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: "high" | "medium" | "low";
    progress: number;
    dueDate: string;
    projectName: string;
    assignedDate: string;
    workDate: string;
    completedDate: string;
    assigneeUsername: string;
    assignedByUsername: string;
    assigneeId: string;
  };

  let tasks: CalendarTask[] = [];
  let accounts: { id: string; username: string }[] = [];

  try {
    const client = await clientPromise;
    const [records, userDirectory] = await Promise.all([
      client
        .db()
        .collection("tasks")
        .find(isAdmin ? {} : { assigneeId: user.id })
        .sort({ dueDate: 1, createdAt: -1 })
        .toArray(),
      getUserDirectory(),
    ]);

    accounts = isAdmin
      ? userDirectory.map(({ id, username }) => ({ id, username }))
      : [{ id: user.id, username: user.username }];
    const usernameById = new Map(userDirectory.map((u) => [u.id, u.username]));
    if (isAdmin) usernameById.set(user.id, user.username);

    tasks = records
      .filter((r) => (typeof r.dueDate === "string" && r.dueDate) || r.createdAt)
      .map((r) => {
        const taskStatus: TaskStatus = r.completed ? "completed" : normalizeTaskStatus(r.status, r.progress);
        const assignedDate = toIsoDate(r.assignedAt ?? r.createdAt);
        const workDate = toIsoDate(r.updatedAt) || assignedDate;
        const completedDate = toIsoDate(r.completedAt) || (taskStatus === "completed" ? workDate : "");
        return {
          id: r._id.toString(),
          title: String(r.title),
          description: typeof r.description === "string" ? r.description : "",
          status: taskStatus,
          priority: isTaskPriority(r.priority) ? r.priority : "low",
          progress: resolveTaskProgress(r.progress, taskStatus, Boolean(r.completed)),
          dueDate: typeof r.dueDate === "string" ? r.dueDate : "",
          projectName: typeof r.projectName === "string" ? r.projectName : "",
          assignedDate,
          workDate,
          completedDate,
          assigneeUsername:
            typeof r.assigneeUsername === "string"
              ? r.assigneeUsername
              : (usernameById.get(String(r.assigneeId ?? "")) ?? user.username),
          assignedByUsername:
            typeof r.userId === "string" ? (usernameById.get(r.userId) ?? "") : "",
          assigneeId:
            typeof r.assigneeId === "string" ? r.assigneeId : user.id,
        };
      });
  } catch {
    // DB error handled silently; empty calendar shown
  }

  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar
        activeModule="calendar"
        isAdmin={isAdmin}
        navigationMode={isAdmin ? "admin" : "user"}
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton fallbackHref={isAdmin ? "/admin" : "/dashboard"} />
            <h1 className="text-base font-bold text-[var(--text-heading)]">Calendar</h1>
          </div>
          <Suspense fallback={<div className="size-9 rounded-full bg-[var(--accent-soft)]" />}>
            <HeaderAccountMenu />
          </Suspense>
        </header>
        <CalendarView tasks={tasks} accounts={accounts} isAdmin={isAdmin} />
      </div>
    </main>
  );
}
