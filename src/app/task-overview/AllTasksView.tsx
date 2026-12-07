"use client";

/* eslint-disable react-hooks/refs */

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { TaskStatusIcon, type TaskStatus } from "../users/Sidebar";
import {
  deriveStatusFromProgress,
  formatDateDMY,
} from "@/lib/task-scoring";

type OverviewTask = {
  id: string;
  title: string;
  description: string;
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
  pending: { bg: "bg-[#edf3ff]", text: "text-[#4f86e8]", border: "border-[#c5d8f8]" },
  scheduled: { bg: "bg-[#edf3ff]", text: "text-[#4f86e8]", border: "border-[#c5d8f8]" },
  "in-progress": { bg: "bg-[#e8f6fc]", text: "text-[#35a8db]", border: "border-[#b2e1f5]" },
  review: { bg: "bg-[#fef5e6]", text: "text-[#d6881f]", border: "border-[#fddba0]" },
  completed: { bg: "bg-[#e7f8f6]", text: "text-[#22bba8]", border: "border-[#b2eae5]" },
};

const priorityColors: Record<string, string> = {
  high: "bg-[#fdeaf0] text-[#d6426d]",
  medium: "bg-[#fef5e6] text-[#d6881f]",
  low: "bg-[#e7f8f6] text-[#1d9f94]",
};

const statusLabels: Record<string, string> = {
  pending: "Pending",
  scheduled: "Pending",
  "in-progress": "In Progress",
  review: "In Progress",
  completed: "Completed",
};

const priorityWeights = { high: 100, medium: 60, low: 30 };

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
  const [groupBy, setGroupBy] = useState<"status" | "priority" | "assignee">("status");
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
        assigneeFilter === "all" || t.assigneeId === assigneeFilter;
      const matchSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.assigneeUsername.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q);
      return matchStatus && matchPriority && matchAssignee && matchSearch;
    });
  }, [tasks, statusFilter, priorityFilter, assigneeFilter, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, OverviewTask[]>();
    for (const task of filtered) {
      const key =
        groupBy === "status"
          ? task.status
          : groupBy === "priority"
            ? task.priority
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

  const stats = useMemo(() => ({
    total: tasks.length,
    completed: tasks.filter((t) => t.status === "completed").length,
    overdue: tasks.filter(isOverdue).length,
    inProgress: tasks.filter((t) => t.status === "in-progress").length,
    avgProgress: tasks.length
      ? Math.round(tasks.reduce((s, t) => s + t.progress, 0) / tasks.length)
      : 0,
    totalScore: tasks.reduce((s, t) => s + Math.round((priorityWeights[t.priority] * t.progress) / 100), 0),
  }), [tasks, isOverdue]);

  const submoduleSummaries = useMemo(() => {
    const submodules: { key: TaskStatus; label: string; desc: string }[] = [
      { key: "pending", label: "Pending", desc: "Tasks assigned and ready to start" },
      { key: "in-progress", label: "In Progress", desc: "Tasks currently being worked on" },
      { key: "completed", label: "Completed", desc: "Finished and verified tasks" },
    ];
    return submodules.map((sub) => {
      const list = tasks.filter((t) => t.status === sub.key);
      const avg = list.length
        ? Math.round(list.reduce((s, t) => s + t.progress, 0) / list.length)
        : 0;
      return { ...sub, count: list.length, avgProgress: avg };
    });
  }, [tasks]);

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
    <div className="p-4 sm:p-6 lg:p-7">
      {/* Submodule Overall View */}
      <section aria-label="Task submodules overview" className="mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#252a32]">Task Submodules — Overall View</h2>
            <p className="text-[11px] text-[#8e949e]">
              Summary across all task submodules; click any submodule to access assigned users, tasks, and progress.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg bg-[#4e86e8] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#3e76ce]"
          >
            Open Task Board
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {submoduleSummaries.map((sub) => {
            const sc = statusColors[sub.key];
            return (
              <Link
                key={sub.key}
                href={`/?status=${sub.key}`}
                className="group rounded-xl border border-[#edf0f4] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#d8e4fa] hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${sc.bg} ${sc.text}`}>
                    <TaskStatusIcon status={sub.key} className="size-3.5" />
                    {sub.label}
                  </span>
                  <span className="text-xl font-bold text-[#252a32]">{sub.count}</span>
                </div>
                <p className="mt-2.5 text-[11px] text-[#8e949e]">{sub.desc}</p>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#edf0f4]">
                    <div
                      className="h-full rounded-full bg-[#4e86e8] transition-all"
                      style={{ width: `${sub.avgProgress}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-[#616773]">{sub.avgProgress}%</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Stats */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Total Tasks", value: stats.total, color: "text-[#4e86e8]" },
          { label: "Completed", value: stats.completed, color: "text-[#22bba8]" },
          { label: "In Progress", value: stats.inProgress, color: "text-[#35a8db]" },
          { label: "Overdue", value: stats.overdue, color: "text-[#e1556c]" },
          { label: "Avg Progress", value: `${stats.avgProgress}%`, color: "text-[#8b6fe8]" },
          { label: "Total Score", value: `${stats.totalScore}`, color: "text-[#f3aa43]" },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-xl border border-[#edf0f4] bg-white p-4">
            <p className="text-xs text-[#8e949e]">{label}</p>
            <p className={`mt-1.5 text-2xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </section>

      {errorMessage && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {errorMessage}
        </p>
      )}

      {/* Controls */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-[#e9ecf1] bg-white px-3 sm:w-[220px]">
          <span className="text-[#a1a6af]">⌕</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or users..."
            className="w-full text-xs outline-none"
          />
        </label>

        <select
          aria-label="Filter by assigned user"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-9 rounded-lg border border-[#e9ecf1] bg-white px-3 text-xs text-[#616773]"
        >
          <option value="all">All Assigned Users</option>
          {assigneeOptions.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.username}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-1 rounded-lg border border-[#e9ecf1] bg-white p-1">
          {(["all", "pending", "in-progress", "completed"] as Filter[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${statusFilter === s ? "bg-[#edf3ff] text-[#4e86e8]" : "text-[#777d88] hover:bg-[#f6f7fb]"}`}
            >
              {s === "all" ? "All" : statusLabels[s]}
            </button>
          ))}
        </div>

        <div className="flex gap-1 rounded-lg border border-[#e9ecf1] bg-white p-1">
          {(["all", "high", "medium", "low"] as PriorityFilter[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriorityFilter(p)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${priorityFilter === p ? "bg-[#edf3ff] text-[#4e86e8]" : "text-[#777d88] hover:bg-[#f6f7fb]"}`}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2 text-xs text-[#777d88]">
          <span>Group by:</span>
          {(["status", "priority", "assignee"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupBy(g)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${groupBy === g ? "bg-[#4e86e8] text-white" : "border border-[#e9ecf1] bg-white hover:bg-[#f6f7fb]"}`}
            >
              {g.charAt(0).toUpperCase() + g.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Task List */}
      <div className="space-y-6">
        {grouped.size === 0 ? (
          <div className="rounded-xl border border-dashed border-[#e5e9f0] bg-white px-6 py-12 text-center text-sm text-[#8e949e]">
            No tasks match the current filters.
          </div>
        ) : (
          [...grouped.entries()].map(([groupKey, groupTasks]) => {
            const sc = statusColors[groupKey];
            return (
              <div key={groupKey}>
                <div className="mb-2 flex items-center gap-2">
                  <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sc ? `${sc.bg} ${sc.text}` : "bg-[#f0f2f6] text-[#4b525e]"}`}>
                    {groupBy === "status"
                      ? statusLabels[groupKey] ?? groupKey
                      : groupKey.charAt(0).toUpperCase() + groupKey.slice(1)}
                  </span>
                  <span className="text-xs text-[#a1a6af]">{groupTasks.length} task{groupTasks.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-[#edf0f4] bg-white">
                  <table className="w-full min-w-[760px] text-xs">
                    <thead>
                      <tr className="border-b border-[#f0f2f6] text-left text-[10px] font-semibold text-[#8e949e]">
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
                            className="border-b border-[#f7f8fb] last:border-0 hover:bg-[#fafbfd]"
                          >
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[#252a32]">{task.title}</p>
                              {task.description && (
                                <p className="mt-0.5 line-clamp-1 text-[10px] text-[#9da2aa]">{task.description}</p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#edf3ff] text-[9px] font-bold text-[#4e86e8]">
                                  {task.assigneeUsername.slice(0, 2).toUpperCase()}
                                </span>
                                <div>
                                  <p className="text-[11px] font-medium text-[#4b525e]">
                                    {task.assigneeUsername}
                                  </p>
                                  {task.assignedByUsername && (
                                    <p className="text-[9px] text-[#9da2aa]">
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
                                <span className="text-[#4b525e]">
                                  {formatDateDMY(task.scheduledDate)}
                                </span>
                              ) : (
                                <span className="text-[#c5c9d3]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {task.dueDate ? (
                                <span className={overdue ? "font-semibold text-[#e1556c]" : "text-[#4b525e]"}>
                                  {formatDateDMY(task.dueDate)}
                                  {overdue && " ⚠"}
                                </span>
                              ) : (
                                <span className="text-[#c5c9d3]">—</span>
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
                                    className="h-2 w-24 cursor-pointer accent-[#4e86e8]"
                                  />
                                ) : (
                                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#edf0f4]">
                                    <div
                                      className="h-full rounded-full bg-[#4e86e8] transition-all"
                                      style={{ width: `${task.progress}%` }}
                                    />
                                  </div>
                                )}
                                <span className="text-[10px] font-semibold text-[#4b525e]">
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
