"use client";

import { useEffect, useMemo, useState } from "react";
import { TaskStatusIcon, type TaskStatus } from "../users/Sidebar";
import { deriveStatusFromProgress, formatDateDMY } from "@/lib/task-scoring";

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
};

const statusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  scheduled: "Pending",
  "in-progress": "In Progress",
  review: "In Progress",
  completed: "Completed",
};

const priorityBadgeStyles: Record<AdminTask["priority"], string> = {
  high: "bg-[#fdeaf0] text-[#d6426d]",
  medium: "bg-[#fef5e6] text-[#d6881f]",
  low: "bg-[#e7f8f6] text-[#1d9f94]",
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

export default function AdminPanel({ users, initialTasks }: Props) {
  const [tasks, setTasks] = useState(initialTasks);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<AdminTask["priority"]>("medium");
  const [status, setStatus] = useState<TaskStatus>("pending");
  const [progress, setProgress] = useState(0);
  const [dueDate, setDueDate] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [assigneeId, setAssigneeId] = useState(users[0]?.id ?? "");
  const [editingTask, setEditingTask] = useState<AdminTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStartDate, setEditStartDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editPriority, setEditPriority] = useState<AdminTask["priority"]>("medium");
  const [editAssigneeId, setEditAssigneeId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [selectedTask, setSelectedTask] = useState<AdminTask | null>(null);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [history, setHistory] = useState<Array<{id:string; username:string; status:string; progress:number; comment:string; updatedAt:string}>>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/tasks", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json() as { tasks?: Array<Record<string, unknown>> };
        if (!active || !Array.isArray(data.tasks)) return;
        setTasks(data.tasks.map((task) => ({
          id: String(task.id), title: String(task.title ?? ""), description: String(task.description ?? ""),
          status: task.status as TaskStatus, priority: task.priority as AdminTask["priority"],
          progress: Number(task.progress ?? 0), dueDate: String(task.dueDate ?? ""),
          startDate: String(task.startDate ?? ""), assignedAt: String(task.assignedAt ?? task.createdAt ?? ""),
          lastUpdated: String(task.lastUpdated ?? task.updatedAt ?? ""), latestComment: String(task.latestComment ?? ""),
          assigneeId: String(task.assigneeId ?? ""), assigneeUsername: String(task.assigneeUsername ?? ""),
          assigneeName: String(task.assigneeName ?? task.assigneeUsername ?? ""), assigneeEmail: String(task.assigneeEmail ?? ""),
        })));
      } catch { /* Keep the last successful dashboard snapshot. */ }
    };
    const timer = window.setInterval(refresh, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const tasksByUser = useMemo(() => {
    const map = new Map<string, AdminTask[]>();
    for (const task of tasks) {
      const list = map.get(task.assigneeId) ?? [];
      list.push(task);
      map.set(task.assigneeId, list);
    }
    return map;
  }, [tasks]);

  const stats = useMemo(
    () => ({
      users: users.length,
      total: tasks.length,
      scheduled: tasks.filter((t) => t.status === "pending" || t.status === "scheduled").length,
      inProgress: tasks.filter((t) => t.status === "in-progress").length,
      review: tasks.filter((t) => t.status === "review").length,
      completed: tasks.filter((t) => t.status === "completed").length,
      highPriority: tasks.filter((t) => t.priority === "high").length,
    }),
    [users.length, tasks],
  );

  async function assignTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          priority,
          status,
          progress,
          dueDate,
          startDate,
          assigneeId,
        }),
      });
      if (!response.ok) {
        setErrorMessage(await getErrorMessage(response));
        return;
      }

      const data = (await response.json()) as { tasks?: AdminTask[] };
      if (Array.isArray(data.tasks) && data.tasks.length > 0) {
        setTasks((current) => [...data.tasks!, ...current]);
      }
      setTitle("");
      setDescription("");
      setDueDate("");
      setStatus("pending");
      setProgress(0);
      setStartDate(new Date().toISOString().slice(0, 10));
      setPriority("medium");
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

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

  function updateStatus(task: AdminTask, nextStatus: TaskStatus) {
    setErrorMessage("");
    void persistTaskUpdate(task.id, { status: nextStatus });
  }

  function reassignTask(task: AdminTask, nextAssigneeId: string) {
    setErrorMessage("");
    void persistTaskUpdate(task.id, { assigneeId: nextAssigneeId });
  }

  function startEditing(task: AdminTask) {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description);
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

  const visibleTasks = tasks.filter((task) =>
    (userFilter === "all" || task.assigneeId === userFilter) &&
    (statusFilter === "all" || task.status === statusFilter) &&
    (priorityFilter === "all" || task.priority === priorityFilter)
  );

  return (
    <div className="p-4 sm:p-6 lg:p-7">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#4e86e8]">Workspace control</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-.04em] text-[#202b3d]">Team overview</h2>
          <p className="mt-1 text-sm text-[#76849a]">Manage assignments and follow progress across your team.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#dce8fa] bg-white px-3 py-2 text-xs font-medium text-[#61728d] shadow-sm">
          <span className="size-2 rounded-full bg-[#36b89b] shadow-[0_0_0_3px_#e6f7f3]" />
          Live workspace
        </span>
      </div>
      <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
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
            className="rounded-2xl border border-[#e8edf4] bg-white p-4 shadow-[0_4px_18px_rgba(27,43,67,.035)] transition hover:-translate-y-0.5 hover:shadow-[0_10px_26px_rgba(27,43,67,.07)]"
          >
            <p className="text-[11px] font-medium text-[#8491a5]">{label}</p>
            <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-.04em] text-[#202b3d]">{value}</p>
          </div>
        ))}
      </section>

      <section className="mb-6 rounded-2xl border border-[#e8edf4] bg-white p-5 shadow-[0_4px_18px_rgba(27,43,67,.035)] sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#edf4ff] text-[#4e86e8]">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </span>
          <div><h2 className="text-sm font-semibold text-[#202b3d]">Create an assignment</h2><p className="mt-0.5 text-xs text-[#8491a5]">Choose an owner and set a clear deadline.</p></div>
        </div>
        <form onSubmit={assignTask} className="space-y-4">
          <label className="block text-xs font-semibold">
            Task title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={200}
              className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal outline-none focus:border-[#4e86e8]"
            />
          </label>
          <label className="block text-xs font-semibold">
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              rows={2}
              className="mt-2 w-full rounded-lg border border-[#e7eaf0] px-3 py-3 text-sm font-normal outline-none focus:border-[#4e86e8]"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-xs font-semibold">
              Assign to
              <select
                value={assigneeId}
                onChange={(event) => setAssigneeId(event.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
              >
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.username})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold">
              Start date
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
                className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-semibold">
              Due date
              <input
                type="date"
                value={dueDate}
                min={startDate}
                onChange={(event) => setDueDate(event.target.value)}
                required
                className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-semibold">
              Priority
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as AdminTask["priority"])
                }
                className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
              >
                <option value="low">Low (30 pts)</option>
                <option value="medium">Medium (60 pts)</option>
                <option value="high">High (100 pts)</option>
              </select>
            </label>
            <label className="block text-xs font-semibold">
              Status
              <select
                value={status}
                onChange={(event) => {
                  const next = event.target.value as TaskStatus;
                  setStatus(next);
                  setProgress(next === "pending" || next === "scheduled" ? 0 : next === "completed" ? 100 : 45);
                }}
                className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
              >
                {Object.entries(statusLabels).filter(([value]) => value !== "completed" && value !== "scheduled" && value !== "review").map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-xs font-semibold">
            <span className="flex justify-between"><span>Initial progress</span><span className="text-[#4e86e8]">{progress}%</span></span>
            <input type="range" min={0} max={100} step={1} value={progress} onChange={(event) => { const value = Number(event.target.value); setProgress(value); setStatus(deriveStatusFromProgress(value, status)); }} className="mt-2 w-full accent-[#4e86e8]" />
          </label>
          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              {errorMessage}
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting || users.length === 0}
              className="h-10 rounded-lg bg-[#4e86e8] px-4 text-xs font-semibold text-white disabled:opacity-60"
            >
              {isSubmitting ? "Assigning..." : "Assign task"}
            </button>
          </div>
        </form>
      </section>

      <section className="mb-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-sm font-bold">Assigned All</h2><p className="mt-1 text-[11px] text-[#8e949e]">All tasks across users, refreshed every few seconds.</p></div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter tasks by user" value={userFilter} onChange={(e)=>setUserFilter(e.target.value)} className="h-9 rounded-lg border border-[#e9ecf1] bg-white px-3 text-xs"><option value="all">All users</option>{users.map((u)=><option key={u.id} value={u.id}>{u.name}</option>)}</select>
            <select aria-label="Filter tasks by status" value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value)} className="h-9 rounded-lg border border-[#e9ecf1] bg-white px-3 text-xs"><option value="all">All statuses</option><option value="pending">Pending</option><option value="in-progress">In Progress</option><option value="completed">Completed</option></select>
            <select aria-label="Filter tasks by priority" value={priorityFilter} onChange={(e)=>setPriorityFilter(e.target.value)} className="h-9 rounded-lg border border-[#e9ecf1] bg-white px-3 text-xs"><option value="all">All priorities</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-[#edf0f4] bg-white">
          <table className="w-full min-w-[1050px] text-xs">
            <thead><tr className="border-b border-[#f0f2f6] text-left text-[10px] font-semibold text-[#8e949e]">{["User Name","Task Title","Description","Assigned Date","Due Date","Priority","Status","Progress","Last Updated"].map((v)=><th key={v} className="px-3 py-3">{v}</th>)}</tr></thead>
            <tbody>{visibleTasks.map((task)=><tr key={task.id} className="border-b border-[#f7f8fb] last:border-0 hover:bg-[#fafbfd]">
              <td className="px-3 py-3"><button className="text-left font-semibold text-[#4e86e8]" onClick={()=>setSelectedUser(users.find((u)=>u.id===task.assigneeId) ?? null)}>{task.assigneeName || task.assigneeUsername}<span className="block text-[9px] font-normal text-[#8e949e]">{task.assigneeEmail || task.assigneeUsername}</span></button></td>
              <td className="px-3 py-3"><button className="text-left font-semibold text-[#252a32] hover:text-[#4e86e8]" onClick={()=>void openTask(task)}>{task.title}</button></td>
              <td className="max-w-[220px] truncate px-3 py-3 text-[#777d88]" title={task.description}>{task.description || "—"}</td>
              <td className="px-3 py-3">{formatDateDMY((task.assignedAt ?? "").slice(0,10)) || "—"}</td>
              <td className="px-3 py-3">{formatDateDMY(task.dueDate) || "—"}</td>
              <td className="px-3 py-3"><span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${priorityBadgeStyles[task.priority]}`}>{task.priority}</span></td>
              <td className="px-3 py-3">{statusLabels[task.status]}</td>
              <td className="px-3 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#edf0f4]"><div className="h-full rounded-full bg-[#4e86e8]" style={{width:`${task.progress}%`}} /></div><span>{task.progress}%</span></div></td>
              <td className="px-3 py-3" title={task.latestComment}>{formatDateDMY((task.lastUpdated ?? "").slice(0,10)) || "—"}{task.latestComment ? <p className="max-w-[150px] truncate text-[9px] text-[#8e949e]">{task.latestComment}</p>:null}</td>
            </tr>)}{visibleTasks.length===0&&<tr><td colSpan={9} className="px-4 py-10 text-center text-[#8e949e]">No assigned tasks match these filters.</td></tr>}</tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xs font-bold">Users &amp; their tasks</h2>
        {users.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#e5e9f0] bg-white px-4 py-8 text-center text-xs text-[#8e949e]">
            No users found.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {users.map((user) => {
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
                <div
                  key={user.id}
                  className="rounded-xl border border-[#edf0f4] bg-white p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#edf3ff] text-[10px] font-bold text-[#4e86e8]">
                        {user.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="truncate text-xs font-bold text-[#252a32]">
                        {user.name}
                      </span>
                    </div>
                    <span className="rounded-full bg-[#f0f2f6] px-2 py-0.5 text-[9px] font-semibold text-[#616773]">
                      {completed}/{userTasks.length} done · {pending} pending ·{" "}
                      {avgProgress}% avg
                    </span>
                  </div>
                  <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-[#edf0f4]"><div className="h-full rounded-full bg-[#4e86e8] transition-all" style={{width:`${avgProgress}%`}} /></div>

                  {userTasks.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#e5e9f0] px-3 py-4 text-center text-[10px] text-[#8e949e]">
                      No tasks assigned yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {userTasks.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-lg border border-[#f0f2f4] bg-[#fafbfd] p-2.5"
                        >
                          <div className="mb-1.5 flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-start gap-1.5">
                              <TaskStatusIcon
                                status={task.status}
                                className="mt-0.5 size-3.5 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="break-words text-[11px] font-semibold leading-4 text-[#252a32]">
                                  {task.title}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[9px]">
                                  <span
                                    className={`rounded px-1.5 py-0.5 font-semibold ${priorityBadgeStyles[task.priority]}`}
                                  >
                                    {task.priority}
                                  </span>
                                  {task.dueDate && (
                                    <span className="text-[#9da2aa]">
                                      Due {formatDateDMY(task.dueDate)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <button type="button" onClick={() => startEditing(task)} className="text-[10px] font-semibold text-[#4e86e8]">Edit</button>
                              <button type="button" onClick={() => deleteTask(task)} className="text-[12px] text-[#bdc1c7] hover:text-[#e1556c]" aria-label={`Delete ${task.title}`}>×</button>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#edf0f4]"><div className="h-full rounded-full bg-[#4e86e8]" style={{width:`${task.progress}%`}} /></div>
                            <span className="w-8 shrink-0 text-right text-[9px] font-semibold text-[#4e86e8]">
                              {task.progress}%
                            </span>
                          </div>

                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            onChange={(event) =>
                              updateStatus(
                                task,
                                event.target.value as TaskStatus,
                              )
                            }
                            className="mt-1.5 h-7 w-full rounded-md border border-[#edf0f4] px-2 text-[9px] text-[#777d88]"
                          >
                            {Object.entries(statusLabels).filter(([value]) => value !== "scheduled" && value !== "review").map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                          <select
                            aria-label={`Assignee for ${task.title}`}
                            value={task.assigneeId}
                            onChange={(event) =>
                              reassignTask(task, event.target.value)
                            }
                            className="mt-1.5 h-7 w-full rounded-md border border-[#edf0f4] px-2 text-[9px] text-[#777d88]"
                          >
                            {users.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.username})
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d2430]/25 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Edit task">
          <form className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl" onSubmit={async (event) => { event.preventDefault(); await persistTaskUpdate(editingTask.id, { title: editTitle, description: editDescription, startDate: editStartDate, dueDate: editDueDate, priority: editPriority, assigneeId: editAssigneeId }); setEditingTask(null); }}>
            <div className="flex items-center justify-between"><h2 className="text-base font-bold">Edit task</h2><button type="button" onClick={() => setEditingTask(null)} className="text-xl text-[#8e949e]">×</button></div>
            <label className="block text-xs font-semibold">Task title<input required maxLength={200} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal" /></label>
            <label className="block text-xs font-semibold">Description<textarea maxLength={2000} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={3} className="mt-2 w-full rounded-lg border border-[#e7eaf0] p-3 text-sm font-normal" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold">Assign to<select value={editAssigneeId} onChange={(e) => setEditAssigneeId(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e7eaf0] px-2 text-sm font-normal">{users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.username})</option>)}</select></label>
              <label className="block text-xs font-semibold">Start date<input required type="date" value={editStartDate} onChange={(e) => setEditStartDate(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e7eaf0] px-2 text-sm font-normal" /></label>
              <label className="block text-xs font-semibold">Due date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#e7eaf0] px-2 text-sm font-normal" /></label>
              <label className="block text-xs font-semibold">Priority<select value={editPriority} onChange={(e) => setEditPriority(e.target.value as AdminTask["priority"])} className="mt-2 h-10 w-full rounded-lg border border-[#e7eaf0] px-2 text-sm font-normal"><option value="low">Low (30 pts)</option><option value="medium">Medium (60 pts)</option><option value="high">High (100 pts)</option></select></label>
            </div>
            {errorMessage && <p role="alert" className="text-xs text-red-700">{errorMessage}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingTask(null)} className="h-9 rounded-lg border border-[#e7eaf0] px-4 text-xs">Cancel</button><button type="submit" className="h-9 rounded-lg bg-[#4e86e8] px-4 text-xs font-semibold text-white">Save changes</button></div>
          </form>
        </div>
      )}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d2430]/25 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="User details">
          <section className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between"><div><h2 className="text-base font-bold">{selectedUser.name}</h2><p className="mt-1 text-xs text-[#777d88]">{selectedUser.email || "No email on file"} · @{selectedUser.username}</p><p className="mt-1 break-all text-[10px] text-[#9da2aa]">User ID: {selectedUser.id}</p></div><button type="button" onClick={()=>setSelectedUser(null)} className="text-xl text-[#8e949e]" aria-label="Close user details">×</button></div>
            <h3 className="mb-2 mt-5 text-xs font-bold">Assigned tasks</h3>
            {(tasksByUser.get(selectedUser.id) ?? []).length===0?<p className="rounded-lg bg-[#f8f9fc] p-4 text-xs text-[#8e949e]">No tasks assigned yet.</p>:<ul className="space-y-2">{(tasksByUser.get(selectedUser.id) ?? []).map((task)=><li key={task.id} className="rounded-lg border border-[#edf0f4] p-3"><div className="flex justify-between gap-3"><button className="text-left text-xs font-semibold text-[#4e86e8]" onClick={()=>{setSelectedUser(null); void openTask(task);}}>{task.title}</button><span className="text-[10px] text-[#777d88]">{task.progress}% · {statusLabels[task.status]}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#edf0f4]"><div className="h-full rounded-full bg-[#4e86e8]" style={{width:`${task.progress}%`}} /></div></li>)}</ul>}
          </section>
        </div>
      )}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d2430]/25 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Task progress history">
          <section className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4"><div><h2 className="text-base font-bold">{selectedTask.title}</h2><p className="mt-1 text-xs text-[#777d88]">Assigned to {selectedTask.assigneeUsername} · {selectedTask.progress}% complete</p><p className="mt-2 text-xs text-[#777d88]">{selectedTask.description || "No description"}</p></div><button type="button" onClick={()=>setSelectedTask(null)} className="text-xl text-[#8e949e]" aria-label="Close task details">×</button></div>
            <div className="mt-5"><h3 className="mb-3 text-xs font-bold">Progress history</h3>{history.length===0?<p className="rounded-lg bg-[#f8f9fc] p-4 text-xs text-[#8e949e]">No progress updates yet.</p>:<ol className="space-y-3">{history.map((entry)=><li key={entry.id} className="border-l-2 border-[#dbe6fa] pl-3"><div className="flex items-center justify-between gap-3 text-[10px] text-[#8e949e]"><span className="font-semibold text-[#4e86e8]">{entry.username || selectedTask.assigneeUsername}</span><span>{new Date(entry.updatedAt).toLocaleString()}</span></div><p className="mt-1 text-xs font-semibold text-[#252a32]">{entry.progress}% · {entry.status}</p>{entry.comment&&<p className="mt-1 text-xs text-[#777d88]">{entry.comment}</p>}</li>)}</ol>}</div>
          </section>
        </div>
      )}
    </div>
  );
}
