"use client";

/* eslint-disable react-hooks/refs */

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import type { TaskStatus } from "../users/Sidebar";
import {
  deriveStatusFromProgress,
  formatDateDMY,
} from "@/lib/task-scoring";

type OverviewTask = {
  id: string;
  title: string;
  description: string;
  projectName?: string;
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

type AccountOption = {
  id: string;
  username: string;
};

type Filter = "all" | TaskStatus;
type PriorityFilter = "all" | "high" | "medium" | "low";

const statusColors: Record<string, { bg: string; text: string; border: string }> = {
  pending: { bg: "bg-[var(--accent-soft)]", text: "text-[var(--accent-strong)]", border: "border-[var(--accent-border)]" },
  scheduled: { bg: "bg-[var(--accent-soft)]", text: "text-[var(--accent-strong)]", border: "border-[var(--accent-border)]" },
  "in-progress": { bg: "bg-[var(--badge-info-bg)]", text: "text-[var(--badge-info-text)]", border: "border-[var(--border-subtle)]" },
  review: { bg: "bg-[var(--badge-warn-bg)]", text: "text-[var(--badge-warn-text)]", border: "border-[var(--border-subtle)]" },
  completed: { bg: "bg-[var(--badge-success-bg)]", text: "text-[var(--badge-success-text)]", border: "border-[var(--border-subtle)]" },
};

const priorityColors: Record<string, string> = {
  high: "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
  medium: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  low: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
};

const statusLabels: Record<string, string> = {
  pending: "Pending",
  scheduled: "Pending",
  "in-progress": "In Progress",
  review: "In Progress",
  completed: "Completed",
};

export default function AllTasksView({
  tasks: initialTasks,
  accounts = [],
  currentUserId,
  isAdmin = false,
}: {
  tasks: OverviewTask[];
  accounts?: AccountOption[];
  currentUserId: string;
  isAdmin?: boolean;
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [statusFilter, setStatusFilter] = useState<Filter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState<"status" | "priority" | "assignee" | "project">("status");
  const [errorMessage, setErrorMessage] = useState("");
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const isOverdue = useCallback((task: OverviewTask) => {
    if (!task.dueDate || task.status === "completed") return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(task.dueDate + "T00:00:00") < today;
  }, []);

  async function persistProgress(taskId: string, nextProgress: number) {
    setErrorMessage("");
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progress: nextProgress }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setErrorMessage(body?.error ?? "Could not update task progress.");
        return;
      }
      const data = (await response.json()) as {
        task?: { id: string; status: TaskStatus; progress: number };
      };
      if (data.task) {
        setTasks((current) =>
          current.map((item) =>
            item.id === taskId
              ? { ...item, status: data.task!.status, progress: data.task!.progress }
              : item,
          ),
        );
      }
    } catch {
      setErrorMessage("Could not connect to the server. Please try again.");
    }
  }

  function handleProgressChange(task: OverviewTask, rawValue: number) {
    const nextProgress = Math.round(Math.min(100, Math.max(0, rawValue)));
    const nextStatus =
      task.status === "completed" && !isAdmin
        ? "completed"
        : deriveStatusFromProgress(nextProgress, task.status);

    setTasks((current) =>
      current.map((item) =>
        item.id === task.id
          ? { ...item, progress: nextProgress, status: nextStatus }
          : item,
      ),
    );

    if (timersRef.current[task.id]) {
      clearTimeout(timersRef.current[task.id]);
    }
    timersRef.current[task.id] = setTimeout(() => {
      delete timersRef.current[task.id];
      void persistProgress(task.id, nextProgress);
    }, 200);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchStatus = statusFilter === "all" || t.status === statusFilter;
      const matchPriority = priorityFilter === "all" || t.priority === priorityFilter;
      const matchAssignee =
        !isAdmin || assigneeFilter === "all" || t.assigneeId === assigneeFilter;
      const matchSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.assigneeUsername.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q);
      return matchStatus && matchPriority && matchAssignee && matchSearch;
    });
  }, [tasks, statusFilter, priorityFilter, assigneeFilter, search, isAdmin]);

  const grouped = useMemo(() => {
    const map = new Map<string, OverviewTask[]>();
    for (const task of filtered) {
      const key =
        groupBy === "status"
          ? task.status
          : groupBy === "priority"
            ? task.priority
            : groupBy === "project"
              ? task.projectName || "No project"
              : task.assigneeUsername || "Unassigned";
      const existing = map.get(key) ?? [];
      map.set(key, [...existing, task]);
    }
    if (groupBy === "status") {
      const order = ["pending", "scheduled", "in-progress", "review", "completed"];
      return new Map([...map.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])));
    }
    if (groupBy === "priority") {
      const order = ["high", "medium", "low"];
      return new Map([...map.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])));
    }
    return new Map([...map.entries()].sort((a, b) => a[0].localeCompare(b[0])));
  }, [filtered, groupBy]);

  const assigneeOptions = useMemo(() => {
    if (accounts.length > 0) return accounts;
    const map = new Map<string, string>();
    for (const t of tasks) {
      if (t.assigneeId && t.assigneeUsername) {
        map.set(t.assigneeId, t.assigneeUsername);
      }
    }
    return Array.from(map.entries()).map(([id, username]) => ({ id, username }));
  }, [accounts, tasks]);

  return (
    <div className="dashboard-content p-4 sm:p-6 lg:p-7">
      {errorMessage && (
        <p role="alert" className="mb-4 rounded-lg bg-[var(--badge-danger-bg)] px-4 py-2.5 text-xs text-[var(--badge-danger-text)]">
          {errorMessage}
        </p>
      )}

      {/* Controls */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 sm:w-[220px]">
          <span className="text-[var(--text-faint)]">⌕</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or users..."
            className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
          />
        </label>

          {isAdmin && (
            <select
              aria-label="Filter by assigned user"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-9 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)]"
            >
              <option value="all">All Assigned Users</option>
              {assigneeOptions.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.username}
                </option>
              ))}
            </select>
          )}

        <div className="flex flex-wrap gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
          {(["all", "pending", "in-progress", "completed"] as Filter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${statusFilter === s ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]" : "text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"}`}
            >
              {s === "all" ? "All" : statusLabels[s]}
            </button>
          ))}
        </div>

        <div className="flex gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
          {(["all", "high", "medium", "low"] as PriorityFilter[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${priorityFilter === p ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]" : "text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"}`}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2 text-xs text-[var(--text-body)]">
          <span>Group by:</span>
          {(["status", "priority", "assignee", "project"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupBy(g)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${groupBy === g ? "bg-[var(--accent-solid)] text-white" : "border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"}`}
            >
              {g.charAt(0).toUpperCase() + g.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Task List */}
      <div className="space-y-6">
        {grouped.size === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-12 text-center text-sm text-[var(--text-muted)]">
            No tasks match the current filters.
          </div>
        ) : (
          [...grouped.entries()].map(([groupKey, groupTasks]) => {
            const sc = statusColors[groupKey];
            return (
              <div key={groupKey}>
                <div className="mb-2 flex items-center gap-2">
                  <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sc ? `${sc.bg} ${sc.text}` : "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]"}`}>
                    {groupBy === "status"
                      ? statusLabels[groupKey] ?? groupKey
                      : groupBy === "project"
                        ? groupKey
                        : groupKey.charAt(0).toUpperCase() + groupKey.slice(1)}
                  </span>
                  <span className="text-xs text-[var(--text-faint)]">{groupTasks.length} task{groupTasks.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="dashboard-card overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
                  <table className="w-full min-w-[760px] text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-divider)] text-left text-[10px] font-semibold text-[var(--text-muted)]">
                        <th className="px-4 py-2.5">Task</th>
                        <th className="px-4 py-2.5">Assigned User</th>
                        <th className="px-4 py-2.5">Priority</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Assigned Date</th>
                        <th className="px-4 py-2.5">Due Date</th>
                        <th className="px-4 py-2.5">Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupTasks.map((task) => {
                        const overdue = isOverdue(task);
                        const canEditProgress =
                          !isAdmin && task.assigneeId === currentUserId && task.status !== "completed";
                        return (
                          <tr
                            key={task.id}
                            className="border-b border-[var(--border-divider)] last:border-0 hover:bg-[var(--bg-subtle)]"
                          >
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[var(--text-heading)]">{task.title}</p>
                              {task.projectName && (
                                <p className="mt-0.5 text-[10px] font-medium text-[var(--accent)]">
                                  Project: {task.projectName}
                                </p>
                              )}
                              {task.description && (
                                <p className="mt-0.5 line-clamp-1 text-[10px] text-[var(--text-faint)]">{task.description}</p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[9px] font-bold text-[var(--accent-strong)]">
                                  {task.assigneeUsername.slice(0, 2).toUpperCase()}
                                </span>
                                <div>
                                  <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                                    {task.assigneeUsername}
                                  </p>
                                  {task.assignedByUsername && (
                                    <p className="text-[9px] text-[var(--text-faint)]">
                                      by {task.assignedByUsername}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${priorityColors[task.priority]}`}>
                                {task.priority}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {(() => {
                                const s = statusColors[task.status];
                                return (
                                  <Link
                                    href={`/?status=${task.status}`}
                                    className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-semibold ${s.bg} ${s.text}`}
                                  >
                                    {statusLabels[task.status]}
                                  </Link>
                                );
                              })()}
                            </td>
                            <td className="px-4 py-3">
                              {task.scheduledDate ? (
                                <span className="text-[var(--text-secondary)]">
                                  {formatDateDMY(task.scheduledDate)}
                                </span>
                              ) : (
                                <span className="text-[var(--text-faint)]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {task.dueDate ? (
                                <span className={overdue ? "font-semibold text-[var(--badge-danger-text)]" : "text-[var(--text-secondary)]"}>
                                  {formatDateDMY(task.dueDate)}
                                  {overdue && " ⚠"}
                                </span>
                              ) : (
                                <span className="text-[var(--text-faint)]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {canEditProgress ? (
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    value={task.progress}
                                    aria-label={`Progress for ${task.title}`}
                                    onChange={(e) =>
                                      handleProgressChange(task, Number(e.target.value))
                                    }
                                    className="h-2 w-24 cursor-pointer accent-[var(--accent-solid)]"
                                  />
                                ) : (
                                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--bg-track)]">
                                    <div
                                      className="h-full rounded-full bg-[var(--accent-solid)] transition-all"
                                      style={{ width: `${task.progress}%` }}
                                    />
                                  </div>
                                )}
                                <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                                  {task.progress}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
