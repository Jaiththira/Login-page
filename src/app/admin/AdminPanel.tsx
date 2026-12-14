"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { TaskStatus } from "../users/Sidebar";
import { ModuleIcon } from "../users/Sidebar";
import { formatDateDMY } from "@/lib/task-scoring";

export type AdminUser = {
  id: string;
  username: string;
  name: string;
  email: string;
};

export type AdminTask = {
  id: string;
  title: string;
  description: string;
  projectName?: string;
  status: TaskStatus;
  priority: "high" | "medium" | "low";
  progress: number;
  dueDate: string;
  startDate?: string;
  assignedAt?: string;
  lastUpdated?: string;
  latestComment?: string;
  assigneeId: string;
  assigneeUsername: string;
  assigneeName?: string;
  assigneeEmail?: string;
};

type Props = {
  users: AdminUser[];
  initialTasks: AdminTask[];
  searchQuery?: string;
  databaseError?: string | null;
  initialStatusFilter?: "all" | TaskStatus;
  taskView?: "assigned" | "progress" | "completed" | null;
};

const statusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  scheduled: "Pending",
  "in-progress": "In Progress",
  review: "In Progress",
  completed: "Completed",
};

const priorityBadgeStyles: Record<AdminTask["priority"], string> = {
  high: "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
  medium: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  low: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
};

async function getErrorMessage(response: Response) {
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string"
  ) {
    return body.error;
  }
  return "The request failed. Please try again.";
}

export default function AdminPanel({
  users,
  initialTasks,
  searchQuery = "",
  databaseError,
  initialStatusFilter = "all",
  taskView = null,
}: Props) {
  const [tasks, setTasks] = useState(initialTasks);
  const [editingTask, setEditingTask] = useState<AdminTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editProjectName, setEditProjectName] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editPriority, setEditPriority] = useState<AdminTask["priority"]>("medium");
  const [editAssigneeId, setEditAssigneeId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [selectedTask, setSelectedTask] = useState<AdminTask | null>(null);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [history, setHistory] = useState<Array<{id:string; username:string; status:string; progress:number; comment:string; updatedAt:string}>>([]);
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const searchedTasks = useMemo(() => {
    if (!normalizedSearch) return tasks;

    const matchingUserIds = new Set(
      users
        .filter((user) =>
          [user.name, user.username, user.email].some((value) =>
            value.toLowerCase().includes(normalizedSearch),
          ),
        )
        .map((user) => user.id),
    );

    return tasks.filter((task) => {
      const taskText = [
        task.title,
        task.description,
        task.projectName,
        task.status,
        statusLabels[task.status],
        task.priority,
        task.assigneeName,
        task.assigneeUsername,
        task.assigneeEmail,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        taskText.includes(normalizedSearch) ||
        matchingUserIds.has(task.assigneeId)
      );
    });
  }, [normalizedSearch, tasks, users]);
  const visibleUsers = useMemo(
    () =>
      normalizedSearch
        ? users.filter((user) =>
            [user.name, user.username, user.email].some((value) =>
              value.toLowerCase().includes(normalizedSearch),
            ),
          )
        : users,
    [normalizedSearch, users],
  );

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const refresh = async () => {
      try {
        const response = await fetch("/api/tasks", { cache: "no-store" });
        if (response.ok) {
          const data = await response.json() as { tasks?: Array<Record<string, unknown>> };
          if (active && Array.isArray(data.tasks)) {
            setTasks(data.tasks.map((task) => ({
              id: String(task.id), title: String(task.title ?? ""), description: String(task.description ?? ""),
              projectName: String(task.projectName ?? ""),
              status: task.status as TaskStatus, priority: task.priority as AdminTask["priority"],
              progress: Number(task.progress ?? 0), dueDate: String(task.dueDate ?? ""),
              startDate: String(task.startDate ?? ""), assignedAt: String(task.assignedAt ?? task.createdAt ?? ""),
              lastUpdated: String(task.lastUpdated ?? task.updatedAt ?? ""), latestComment: String(task.latestComment ?? ""),
              assigneeId: String(task.assigneeId ?? ""), assigneeUsername: String(task.assigneeUsername ?? ""),
              assigneeName: String(task.assigneeName ?? task.assigneeUsername ?? ""), assigneeEmail: String(task.assigneeEmail ?? ""),
            })));
          }
        }
      } catch { /* Keep the last successful dashboard snapshot. */ }
      finally {
        if (active) timer = window.setTimeout(refresh, 4000);
      }
    };
    timer = window.setTimeout(refresh, 4000);
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  const tasksByUser = useMemo(() => {
    const map = new Map<string, AdminTask[]>();
    for (const task of searchedTasks) {
      const list = map.get(task.assigneeId) ?? [];
      list.push(task);
      map.set(task.assigneeId, list);
    }
    return map;
  }, [searchedTasks]);

  const stats = useMemo(
    () => ({
      users: visibleUsers.length,
      total: searchedTasks.length,
      scheduled: searchedTasks.filter((t) => t.status === "pending" || t.status === "scheduled").length,
      inProgress: searchedTasks.filter((t) => t.status === "in-progress").length,
      review: searchedTasks.filter((t) => t.status === "review").length,
      completed: searchedTasks.filter((t) => t.status === "completed").length,
      completedUsers: new Set(
        searchedTasks
          .filter((task) => task.status === "completed")
          .map((task) => task.assigneeId),
      ).size,
      highPriority: searchedTasks.filter((t) => t.priority === "high").length,
    }),
    [visibleUsers.length, searchedTasks],
  );

  const taskCharts = useMemo(() => {
    const status = [
      {
        label: "Pending",
        value: searchedTasks.filter((task) => task.status === "pending" || task.status === "scheduled").length,
        color: "#f3aa43",
      },
      {
        label: "In Progress",
        value: searchedTasks.filter((task) => task.status === "in-progress" || task.status === "review").length,
        color: "#35a8db",
      },
      {
        label: "Completed",
        value: searchedTasks.filter((task) => task.status === "completed").length,
        color: "#22bba8",
      },
    ];
    const priority = [
      { label: "High", value: searchedTasks.filter((task) => task.priority === "high").length, color: "#ed5c83" },
      { label: "Medium", value: searchedTasks.filter((task) => task.priority === "medium").length, color: "#f3aa43" },
      { label: "Low", value: searchedTasks.filter((task) => task.priority === "low").length, color: "#2bbdb1" },
    ];
    const usersByTasks = visibleUsers
      .map((user) => {
        const assigned = tasksByUser.get(user.id) ?? [];
        return {
          ...user,
          total: assigned.length,
          completed: assigned.filter((task) => task.status === "completed").length,
        };
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

    return { status, priority, usersByTasks };
  }, [searchedTasks, tasksByUser, visibleUsers]);

  function applyOptimistic(taskId: string, next: Partial<AdminTask>) {
    setTasks((current) =>
      current.map((t) => (t.id === taskId ? { ...t, ...next } : t)),
    );
  }

  async function persistTaskUpdate(
    taskId: string,
    patch: {
      status?: TaskStatus;
      progress?: number;
      assigneeId?: string;
      comment?: string;
      title?: string;
      description?: string;
      startDate?: string;
      dueDate?: string;
      priority?: AdminTask["priority"];
      projectName?: string;
    },
  ) {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!response.ok) {
        setErrorMessage(await getErrorMessage(response));
        return;
      }
      const data = (await response.json()) as {
        task?: Partial<AdminTask> & { id: string };
      };
      if (data.task) {
        applyOptimistic(taskId, data.task);
      }
    } catch {
      setErrorMessage("Network error. Please try again.");
    }
  }

  function startEditing(task: AdminTask) {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description);
    setEditProjectName(task.projectName ?? "");
    setEditStartDate(task.startDate || new Date().toISOString().slice(0, 10));
    setEditDueDate(task.dueDate);
    setEditPriority(task.priority);
    setEditAssigneeId(task.assigneeId);
    setErrorMessage("");
  }

  async function deleteTask(task: AdminTask) {
    setErrorMessage("");
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        setErrorMessage(await getErrorMessage(response));
        return;
      }
      setTasks((current) => current.filter((t) => t.id !== task.id));
    } catch {
      setErrorMessage("Network error. Please try again.");
    }
  }

  async function openTask(task: AdminTask) {
    setSelectedTask(task);
    const response = await fetch(`/api/tasks/${task.id}/history`, { cache: "no-store" });
    if (response.ok) {
      const data = await response.json() as { history?: typeof history };
      setHistory(data.history ?? []);
    }
  }

  const visibleTasks = searchedTasks.filter((task) =>
    (userFilter === "all" || task.assigneeId === userFilter) &&
    (statusFilter === "all" || task.status === statusFilter) &&
    (priorityFilter === "all" || task.priority === priorityFilter)
  );
  const displayedTasks =
    taskView === null
      ? visibleTasks.filter((task) => task.status !== "completed")
      : visibleTasks;

  const assignedTaskGroups = useMemo(() => {
    const groups = new Map<
      string,
      { label: string; username: string; tasks: AdminTask[] }
    >();
    for (const task of visibleTasks) {
      const user = users.find((entry) => entry.id === task.assigneeId);
      const key = task.assigneeId || task.assigneeUsername || "unassigned";
      const group = groups.get(key) ?? {
        label: user?.name || task.assigneeName || task.assigneeUsername || "Unassigned",
        username: user?.username || task.assigneeUsername,
        tasks: [],
      };
      group.tasks.push(task);
      groups.set(key, group);
    }
    return [...groups.entries()].map(([id, group]) => ({ id, ...group }));
  }, [users, visibleTasks]);

  function renderTaskRow(task: AdminTask) {
    return (
      <tr key={task.id} className="border-b border-[var(--border-divider)] last:border-0 hover:bg-[var(--bg-subtle)]">
        <td className="px-3 py-3">
          <button
            className="text-left font-semibold text-[var(--accent)] hover:underline"
            onClick={() => setSelectedUser(users.find((u) => u.id === task.assigneeId) ?? null)}
          >
            {task.assigneeName || task.assigneeUsername}
            <span className="block text-[9px] font-normal text-[var(--text-muted)]">
              {task.assigneeEmail || task.assigneeUsername}
            </span>
          </button>
        </td>
        <td className="px-3 py-3">
          <button
            className="text-left font-semibold text-[var(--text-heading)] hover:text-[var(--accent)]"
            onClick={() => void openTask(task)}
          >
            {task.title}
          </button>
          {task.projectName && (
            <span className="mt-1 block text-[9px] text-[var(--text-muted)]">
              Project: {task.projectName}
            </span>
          )}
        </td>
        <td className="max-w-[220px] truncate px-3 py-3 text-[var(--text-body)]" title={task.description}>
          {task.description || "—"}
        </td>
        <td className="px-3 py-3 text-[var(--text-secondary)]">{formatDateDMY((task.assignedAt ?? "").slice(0, 10)) || "—"}</td>
        <td className="px-3 py-3 text-[var(--text-secondary)]">{formatDateDMY(task.dueDate) || "—"}</td>
        <td className="px-3 py-3">
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${priorityBadgeStyles[task.priority]}`}>
            {task.priority}
          </span>
        </td>
        <td className="px-3 py-3 text-[var(--text-secondary)]">{statusLabels[task.status]}</td>
        <td className="px-3 py-3">
          <div className="flex items-center gap-2 text-[var(--text-secondary)]">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--bg-track)]">
              <div className="theme-gradient-fill h-full rounded-full bg-[var(--accent-solid)]" style={{ width: `${task.progress}%` }} />
            </div>
            <span>{task.progress}%</span>
          </div>
        </td>
        <td className="px-3 py-3 text-[var(--text-secondary)]" title={task.latestComment}>
          {formatDateDMY((task.lastUpdated ?? "").slice(0, 10)) || "—"}
          {task.latestComment && (
            <p className="max-w-[150px] truncate text-[9px] text-[var(--text-muted)]">
              {task.latestComment}
            </p>
          )}
        </td>
        <td className="px-3 py-3">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => startEditing(task)} className="font-semibold text-[var(--accent)] hover:underline">
              Edit
            </button>
            <button type="button" onClick={() => void deleteTask(task)} className="font-semibold text-[var(--badge-danger-text)] hover:underline">
              Delete
            </button>
          </div>
        </td>
      </tr>
    );
  }

  const taskRows =
    taskView === "assigned"
      ? assignedTaskGroups.flatMap((group) => [
          <tr key={`user-${group.id}`} className="bg-[var(--bg-subtle)]">
            <th colSpan={10} scope="rowgroup" className="px-3 py-2 text-left text-[10px] font-bold text-[var(--accent-strong)]">
              {group.label}
              {group.username ? ` (@${group.username})` : ""}
              <span className="ml-2 font-normal text-[var(--text-muted)]">
                {group.tasks.length} task{group.tasks.length === 1 ? "" : "s"}
              </span>
            </th>
          </tr>,
          ...group.tasks.map(renderTaskRow),
        ])
      : displayedTasks.map(renderTaskRow);

  return (
    <div className="dashboard-content p-4 sm:p-6 lg:p-7">
      {databaseError && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-[var(--notice-warn-border)] bg-[var(--notice-warn-bg)] px-4 py-3 text-sm text-[var(--notice-warn-title)]"
        >
          {databaseError}
        </p>
      )}
      {taskView === null && (
        <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[var(--accent-strong)] text-[10px] font-bold uppercase tracking-[.16em]">Workspace control</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-.04em] text-[var(--text-heading)]">Team overview</h2>
          <p className="mt-1 text-sm text-[var(--text-body)]">Manage assignments and follow progress across your team.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] shadow-sm">
          <span className="size-2 rounded-full bg-[#36b89b] shadow-[0_0_0_3px_rgba(54,184,155,0.25)]" />
          Live workspace
        </span>
      </div>
      <section className="dashboard-panel mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Total Tasks", value: stats.total },
          { label: "Total Users", value: stats.users },
          { label: "Pending", value: stats.scheduled },
          { label: "In Progress", value: stats.inProgress },
          { label: "Completed", value: stats.completed },
          { label: "High Priority", value: stats.highPriority },
        ].map(({ label, value }) => (
          <div
            key={label}
            className="dashboard-card dashboard-stat-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 shadow-[0_4px_18px_rgba(27,43,67,.035)] transition hover:-translate-y-0.5 hover:border-[var(--accent-border)]"
          >
            <p className="text-[11px] font-medium text-[var(--text-muted)]">{label}</p>
            <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-.04em] text-[var(--text-heading)]">{value}</p>
          </div>
        ))}
      </section>

      <section className="dashboard-panel mb-6">
        <h2 className="mb-3 text-sm font-bold text-[var(--text-heading)]">Admin Modules</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Dashboard", detail: "Return to the Admin overview", href: "/admin", icon: "dashboard" as const },
            { label: "Users", detail: "Review user accounts and activity", href: "/admin/users", icon: "adminUsers" as const },
            { label: "Calendar", detail: "View task dates across users", href: "/calendar", icon: "calendar" as const },
            { label: "Assigned Tasks", detail: "Browse and manage all assignments", href: "/admin?view=assigned", icon: "task" as const },
            { label: "Progress", detail: "Review tasks currently in progress", href: "/admin?view=progress", icon: "analytics" as const },
            { label: "Companies", detail: "Open company records", href: "/companies", icon: "companies" as const },
            { label: "Projects Completed by Users", detail: "Compare completed work by user", href: "/admin/projects", icon: "adminProjects" as const },
          ].map(({ label, detail, href, icon }) => (
            <Link
              key={label}
              href={href}
              className="dashboard-card group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-sm"
            >
              <span className="mb-3 grid size-9 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)] transition group-hover:bg-[var(--accent-soft-hover)]">
                <ModuleIcon module={icon} className="size-4" />
              </span>
              <span className="text-xs font-semibold text-[var(--text-heading)] group-hover:text-[var(--accent)]">{label}</span>
              <span className="mt-1 block text-[10px] text-[var(--text-muted)]">{detail}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Task charts" className="dashboard-panel mb-6 grid gap-4 lg:grid-cols-2">
        <article className="dashboard-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-[0_4px_18px_rgba(27,43,67,.035)]">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[var(--text-heading)]">Task Status</h2>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {normalizedSearch
                ? "Status mix for matching tasks."
                : "Live status mix across tasks assigned to all users."}
            </p>
          </div>
          {stats.total === 0 ? (
            <p className="grid min-h-40 place-items-center text-xs text-[var(--text-muted)]">
              {normalizedSearch
                ? "No matching tasks to chart."
                : "No task data to chart yet."}
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-6 sm:justify-start">
              <svg
                viewBox="0 0 120 120"
                role="img"
                aria-label={`Task status: ${taskCharts.status.map((item) => `${item.label} ${item.value}`).join(", ")}`}
                className="size-36 shrink-0"
              >
                <circle cx="60" cy="60" r="45" fill="none" stroke="var(--bg-track)" strokeWidth="18" />
                {(() => {
                  const circumference = 2 * Math.PI * 45;
                  let offset = 0;
                  return taskCharts.status.map((item) => {
                    const segment = (item.value / stats.total) * circumference;
                    const circle = (
                      <circle
                        key={item.label}
                        cx="60"
                        cy="60"
                        r="45"
                        fill="none"
                        stroke={item.color}
                        strokeWidth="18"
                        strokeDasharray={`${segment} ${circumference - segment}`}
                        strokeDashoffset={-offset}
                        transform="rotate(-90 60 60)"
                        className="transition-all duration-500"
                      />
                    );
                    offset += segment;
                    return circle;
                  });
                })()}
                <text x="60" y="57" textAnchor="middle" className="fill-[var(--text-heading)] text-[19px] font-bold">
                  {stats.total}
                </text>
                <text x="60" y="73" textAnchor="middle" className="fill-[var(--text-muted)] text-[8px]">
                  tasks
                </text>
              </svg>
              <ul className="min-w-40 flex-1 space-y-3">
                {taskCharts.status.map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-4 text-xs">
                    <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <i className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.label}
                    </span>
                    <span className="font-semibold text-[var(--text-heading)]">
                      {item.value}
                      <span className="ml-1 text-[10px] font-normal text-[var(--text-muted)]">
                        ({Math.round((item.value / stats.total) * 100)}%)
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        <article className="dashboard-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-[0_4px_18px_rgba(27,43,67,.035)]">
          <div className="mb-5">
            <h2 className="text-sm font-bold text-[var(--text-heading)]">Tasks by Priority</h2>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {normalizedSearch
                ? "Priority distribution for matching assignments."
                : "Priority distribution for all Admin assignments."}
            </p>
          </div>
          <div className="space-y-5">
            {taskCharts.priority.map((item) => {
              const maxPriority = Math.max(1, ...taskCharts.priority.map((entry) => entry.value));
              return (
                <div key={item.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-secondary)]">{item.label}</span>
                    <span className="font-semibold text-[var(--text-heading)]">{item.value}</span>
                  </div>
                  <div
                    className="h-2.5 overflow-hidden rounded-full bg-[var(--bg-track)]"
                    role="img"
                    aria-label={`${item.value} ${item.label.toLowerCase()} priority tasks`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${(item.value / maxPriority) * 100}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section aria-label="Tasks by user" className="dashboard-card mb-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-[0_4px_18px_rgba(27,43,67,.035)] sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-heading)]">Assigned Tasks by User</h2>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {normalizedSearch
                ? "Assignments for users matching your search."
                : "Counts include seeded and newly assigned tasks from the database."}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-[var(--text-body)]">
            <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[var(--accent-solid)]" />Completed</span>
            <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[var(--bg-track)]" />Remaining</span>
          </div>
        </div>
        {taskCharts.usersByTasks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
            {normalizedSearch
              ? "No users match your search."
              : "No registered users found."}
          </p>
        ) : (
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {(() => {
              const maxUserTasks = Math.max(1, ...taskCharts.usersByTasks.map((entry) => entry.total));
              return taskCharts.usersByTasks.map((entry) => (
                <div key={entry.id} className="min-w-0">
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-[10px]">
                    <span className="truncate font-medium text-[var(--text-secondary)]">
                      {entry.name} <span className="text-[var(--text-faint)]">@{entry.username}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-[var(--text-heading)]">
                      {entry.completed}/{entry.total}
                    </span>
                  </div>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-[var(--bg-track)]"
                    role="img"
                    aria-label={`${entry.name}: ${entry.completed} completed out of ${entry.total} assigned tasks`}
                  >
                    <div
                      className="flex h-full overflow-hidden rounded-full transition-all duration-500"
                      style={{ width: `${(entry.total / maxUserTasks) * 100}%` }}
                    >
                      {entry.total > 0 && (
                        <>
                          <span className="h-full bg-[var(--accent-solid)]" style={{ width: `${(entry.completed / entry.total) * 100}%` }} />
                          <span className="h-full bg-[var(--bg-track)]" style={{ width: `${((entry.total - entry.completed) / entry.total) * 100}%` }} />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ));
            })()}
          </div>
        )}
      </section>
        </>
      )}

      <section className="mb-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-heading)]">
              {taskView === "assigned"
                ? "Assigned All · grouped by user"
                : taskView === "completed"
                  ? "Completed Assignments"
                  : taskView === "progress"
                    ? "In Progress Assignments"
                    : "Active Assignments"}
            </h2>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              {taskView === null
                ? normalizedSearch
                  ? "Matching tasks across users, refreshed every few seconds."
                  : "Active tasks across users, refreshed every few seconds. Completed assignments are available in Assigned Tasks."
                : "All matching tasks across users, refreshed every few seconds."}
            </p>
            {taskView === null && (
              <Link
                href="/admin?view=assigned"
                className="mt-1 inline-block text-[11px] font-semibold text-[var(--accent)] hover:underline"
              >
                View all assigned tasks, including completed
              </Link>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter tasks by user" value={userFilter} onChange={(e)=>setUserFilter(e.target.value)} className="h-9 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)]"><option value="all">All users</option>{users.map((u)=><option key={u.id} value={u.id}>{u.name}</option>)}</select>
            {(taskView === null || taskView === "assigned") && (
              <select aria-label="Filter tasks by status" value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value)} className="h-9 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)]"><option value="all">All statuses</option><option value="pending">Pending</option><option value="in-progress">In Progress</option><option value="completed">Completed</option></select>
            )}
            <select aria-label="Filter tasks by priority" value={priorityFilter} onChange={(e)=>setPriorityFilter(e.target.value)} className="h-9 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)]"><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
          </div>
        </div>
        <div className="dashboard-card overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <table className="w-full min-w-[1200px] text-xs">
            <thead><tr className="border-b border-[var(--border-divider)] text-left text-[10px] font-semibold text-[var(--text-muted)]">{["User Name","Task Title","Description","Assigned Date","Due Date","Priority","Status","Progress","Last Updated","Actions"].map((v)=><th key={v} className="px-3 py-3">{v}</th>)}</tr></thead>
            <tbody>
              {taskRows}
              {(taskView === "assigned" ? visibleTasks.length : displayedTasks.length) === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-[var(--text-muted)]">
                    {taskView === null && statusFilter === "completed" ? (
                      <>
                        Completed assignments are shown in{" "}
                        <Link href="/admin?view=assigned" className="font-semibold text-[var(--accent)] hover:underline">
                          Assigned Tasks
                        </Link>
                        .
                      </>
                    ) : (
                      "No assigned tasks match these filters."
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {taskView === null && (
        <section>
        <h2 className="mb-3 text-xs font-bold text-[var(--text-heading)]">Registered users</h2>
        {visibleUsers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
            {normalizedSearch ? "No users match your search." : "No users found."}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleUsers.map((user) => {
              const userTasks = tasksByUser.get(user.id) ?? [];
              const completed = userTasks.filter(
                (t) => t.status === "completed",
              ).length;
              const pending = userTasks.length - completed;
              const avgProgress = userTasks.length
                ? Math.round(
                    userTasks.reduce((sum, t) => sum + t.progress, 0) /
                      userTasks.length,
                  )
                : 0;
              return (
                <button
                  type="button"
                  key={user.id}
                  onClick={() => setSelectedUser(user)}
                  className="dashboard-card rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 text-left transition hover:border-[var(--accent-border)] hover:shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--accent-strong)]">
                        {user.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="truncate text-xs font-bold text-[var(--text-heading)]">
                        {user.name}
                      </span>
                    </div>
                    <span className="rounded-full bg-[var(--badge-neutral-bg)] px-2 py-0.5 text-[9px] font-semibold text-[var(--badge-neutral-text)]">
                      {userTasks.length} task{userTasks.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="mb-3 truncate text-[10px] text-[var(--text-muted)]">{user.email || `@${user.username}`}</p>
                  <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-track)]">
                    <div className="theme-gradient-fill h-full rounded-full bg-[var(--accent-solid)] transition-all" style={{ width: `${avgProgress}%` }} />
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {completed} completed · {pending} remaining · {avgProgress}% average progress
                  </p>
                  <span className="mt-3 block text-[10px] font-semibold text-[var(--accent)]">View user details →</span>
                </button>
              );
            })}
          </div>
        )}
        </section>
      )}
      {editingTask && (
        <div className="dashboard-overlay fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Edit task">
          <form className="dashboard-dialog w-full max-w-lg space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-solid)] p-6 text-[var(--text-primary)] shadow-2xl" onSubmit={async (event) => { event.preventDefault(); await persistTaskUpdate(editingTask.id, { title: editTitle, description: editDescription, projectName: editProjectName, startDate: editStartDate, dueDate: editDueDate, priority: editPriority, assigneeId: editAssigneeId }); setEditingTask(null); }}>
            <div className="flex items-center justify-between"><h2 className="text-base font-bold text-[var(--text-heading)]">Edit task</h2><button type="button" onClick={() => setEditingTask(null)} className="rounded-md px-2 text-xl text-[var(--text-muted)] hover:bg-[var(--bg-hover)]">×</button></div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Task title<input required maxLength={200} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-sm font-normal text-[var(--text-primary)]" /></label>
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Description<textarea maxLength={2000} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={3} className="mt-2 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] p-3 text-sm font-normal text-[var(--text-primary)]" /></label>
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">Project name<input maxLength={120} value={editProjectName} onChange={(e) => setEditProjectName(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-sm font-normal text-[var(--text-primary)]" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">Assign to<select value={editAssigneeId} onChange={(e) => setEditAssigneeId(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-2 text-sm font-normal text-[var(--text-primary)]">{users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.username})</option>)}</select></label>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">Start date<input required type="date" value={editStartDate} onChange={(e) => setEditStartDate(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-2 text-sm font-normal text-[var(--text-primary)]" /></label>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">Due date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-2 text-sm font-normal text-[var(--text-primary)]" /></label>
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">Priority<select value={editPriority} onChange={(e) => setEditPriority(e.target.value as AdminTask["priority"])} className="mt-2 h-10 w-full rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-2 text-sm font-normal text-[var(--text-primary)]"><option value="low">Low (30 pts)</option><option value="medium">Medium (60 pts)</option><option value="high">High (100 pts)</option></select></label>
            </div>
            {errorMessage && <p role="alert" className="text-xs text-[var(--badge-danger-text)]">{errorMessage}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingTask(null)} className="h-9 rounded-lg border border-[var(--border-subtle)] px-4 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]">Cancel</button><button type="submit" className="theme-gradient-button h-9 rounded-lg px-4 text-xs font-semibold text-white">Save changes</button></div>
          </form>
        </div>
      )}
      {selectedUser && (
        <div className="dashboard-overlay fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="User details">
          <section className="dashboard-dialog max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-solid)] p-6 text-[var(--text-primary)] shadow-2xl">
            <div className="flex items-start justify-between"><div><h2 className="text-base font-bold text-[var(--text-heading)]">{selectedUser.name}</h2><p className="mt-1 text-xs text-[var(--text-body)]">{selectedUser.email || "No email on file"} · @{selectedUser.username}</p><p className="mt-1 break-all text-[10px] text-[var(--text-faint)]">User ID: {selectedUser.id}</p></div><button type="button" onClick={()=>setSelectedUser(null)} className="rounded-md px-2 text-xl text-[var(--text-muted)] hover:bg-[var(--bg-hover)]" aria-label="Close user details">×</button></div>
            <h3 className="mb-2 mt-5 text-xs font-bold text-[var(--text-heading)]">Assigned tasks</h3>
            {(tasksByUser.get(selectedUser.id) ?? []).length===0?<p className="rounded-lg bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-muted)]">No tasks assigned yet.</p>:<ul className="space-y-2">{(tasksByUser.get(selectedUser.id) ?? []).map((task)=><li key={task.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3"><div className="flex justify-between gap-3"><button className="text-left text-xs font-semibold text-[var(--accent)] hover:underline" onClick={()=>{setSelectedUser(null); void openTask(task);}}>{task.title}</button><span className="text-[10px] text-[var(--text-body)]">{task.progress}% · {statusLabels[task.status]}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-track)]"><div className="h-full rounded-full bg-[var(--accent-solid)]" style={{width:`${task.progress}%`}} /></div></li>)}</ul>}
          </section>
        </div>
      )}
      {selectedTask && (
        <div className="dashboard-overlay fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Task progress history">
          <section className="dashboard-dialog max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-solid)] p-6 text-[var(--text-primary)] shadow-2xl">
            <div className="flex items-start justify-between gap-4"><div><h2 className="text-base font-bold text-[var(--text-heading)]">{selectedTask.title}</h2><p className="mt-1 text-xs text-[var(--text-body)]">Assigned to {selectedTask.assigneeUsername} · {selectedTask.progress}% complete</p>{selectedTask.projectName && <p className="mt-2 text-xs font-semibold text-[var(--accent)]">Project: {selectedTask.projectName}</p>}<p className="mt-2 text-xs text-[var(--text-body)]">{selectedTask.description || "No description"}</p></div><button type="button" onClick={()=>setSelectedTask(null)} className="rounded-md px-2 text-xl text-[var(--text-muted)] hover:bg-[var(--bg-hover)]" aria-label="Close task details">×</button></div>
            <div className="mt-5"><h3 className="mb-3 text-xs font-bold text-[var(--text-heading)]">Progress history</h3>{history.length===0?<p className="rounded-lg bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-muted)]">No progress updates yet.</p>:<ol className="space-y-3">{history.map((entry)=><li key={entry.id} className="border-l-2 border-[var(--accent-border)] pl-3"><div className="flex items-center justify-between gap-3 text-[10px] text-[var(--text-muted)]"><span className="font-semibold text-[var(--accent)]">{entry.username || selectedTask.assigneeUsername}</span><span>{new Date(entry.updatedAt).toLocaleString()}</span></div><p className="mt-1 text-xs font-semibold text-[var(--text-heading)]">{entry.progress}% · {entry.status}</p>{entry.comment&&<p className="mt-1 text-xs text-[var(--text-body)]">{entry.comment}</p>}</li>)}</ol>}</div>
          </section>
        </div>
      )}
    </div>
  );
}
