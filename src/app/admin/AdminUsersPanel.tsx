"use client";

import { useMemo, useState } from "react";
import { formatDateDMY } from "@/lib/task-scoring";
import type { TaskStatus } from "../users/Sidebar";

export type AdminDirectoryUser = {
  id: string;
  username: string;
  name: string;
  email: string;
  createdAt: string;
};

export type AdminUserTask = {
  id: string;
  assigneeId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: "high" | "medium" | "low";
  progress: number;
  dueDate: string;
  lastUpdated: string;
};

type HistoryEntry = {
  id: string;
  username: string;
  status: string;
  progress: number;
  comment: string;
  updatedAt: string;
};

type Props = {
  users: AdminDirectoryUser[];
  tasks: AdminUserTask[];
  databaseError?: string | null;
};

const statusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  scheduled: "Pending",
  "in-progress": "In Progress",
  review: "In Progress",
  completed: "Completed",
};

const priorityStyles: Record<AdminUserTask["priority"], string> = {
  high: "bg-[#fdeaf0] text-[#d6426d]",
  medium: "bg-[#fef5e6] text-[#d6881f]",
  low: "bg-[#e7f8f6] text-[#1d9f94]",
};

export default function AdminUsersPanel({
  users,
  tasks,
  databaseError,
}: Props) {
  const [query, setQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<AdminUserTask | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);

  const tasksByUser = useMemo(() => {
    const grouped = new Map<string, AdminUserTask[]>();
    for (const task of tasks) {
      const current = grouped.get(task.assigneeId) ?? [];
      current.push(task);
      grouped.set(task.assigneeId, current);
    }
    return grouped;
  }, [tasks]);

  const visibleUsers = users.filter((user) => {
    const search = query.trim().toLowerCase();
    return (
      !search ||
      user.name.toLowerCase().includes(search) ||
      user.username.toLowerCase().includes(search) ||
      user.email.toLowerCase().includes(search)
    );
  });
  const selectedUser =
    users.find((user) => user.id === selectedUserId) ?? null;
  const selectedTasks = selectedUser
    ? tasksByUser.get(selectedUser.id) ?? []
    : [];
  const completedTasks = tasks.filter((task) => task.status === "completed").length;
  const activeUsers = new Set(tasks.map((task) => task.assigneeId)).size;

  async function openHistory(task: AdminUserTask) {
    setSelectedTask(task);
    setHistory([]);
    setHistoryError("");
    setLoadingHistory(true);
    try {
      const response = await fetch(`/api/tasks/${task.id}/history`, {
        cache: "no-store",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(body?.error || "Could not load task history.");
      }
      const body = (await response.json()) as { history?: HistoryEntry[] };
      setHistory(Array.isArray(body.history) ? body.history : []);
    } catch (error) {
      setHistoryError(
        error instanceof Error ? error.message : "Could not load task history.",
      );
    } finally {
      setLoadingHistory(false);
    }
  }

  return (
    <div className="space-y-6 p-5 sm:p-7">
      {databaseError && (
        <p
          role="alert"
          className="rounded-xl border border-[#f5d6dd] bg-[#fdf1f5] p-4 text-xs text-[#a93455]"
        >
          {databaseError}
        </p>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          ["Registered users", users.length],
          ["Users with tasks", activeUsers],
          ["Completed tasks", completedTasks],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-[#e8edf4] bg-white p-4"
          >
            <p className="text-[11px] font-medium text-[#8491a5]">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-[#202b3d]">
              {value}
            </p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-xl border border-[#edf0f4] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0f2f6] p-4">
          <div>
            <h2 className="text-sm font-bold">User directory</h2>
            <p className="mt-1 text-[11px] text-[#8e949e]">
              Select a user to review their assigned work and progress.
            </p>
          </div>
          <label className="sr-only" htmlFor="admin-user-search">
            Search users
          </label>
          <input
            id="admin-user-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search users"
            className="h-9 w-full rounded-lg border border-[#e7eaf0] px-3 text-xs sm:w-64"
          />
        </div>

        {visibleUsers.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#8e949e]">
            {users.length === 0
              ? "No registered users found."
              : "No users match your search."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-[#f0f2f6] text-[10px] text-[#8e949e]">
                <tr>
                  <th scope="col" className="px-4 py-3">User</th>
                  <th scope="col" className="px-4 py-3">Email</th>
                  <th scope="col" className="px-4 py-3">Joined</th>
                  <th scope="col" className="px-4 py-3">Tasks</th>
                  <th scope="col" className="px-4 py-3">Progress</th>
                  <th scope="col" className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((user) => {
                  const userTasks = tasksByUser.get(user.id) ?? [];
                  const progress = userTasks.length
                    ? Math.round(
                        userTasks.reduce((sum, task) => sum + task.progress, 0) /
                          userTasks.length,
                      )
                    : 0;
                  return (
                    <tr
                      key={user.id}
                      className="border-b border-[#f7f8fb] last:border-0"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#252a32]">{user.name}</p>
                        <p className="mt-0.5 text-[10px] text-[#8e949e]">
                          @{user.username}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#777d88]">
                        {user.email || "—"}
                      </td>
                      <td className="px-4 py-3 text-[#777d88]">
                        {formatDateDMY(user.createdAt.slice(0, 10)) || "—"}
                      </td>
                      <td className="px-4 py-3">{userTasks.length}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div
                            className="h-1.5 w-16 overflow-hidden rounded-full bg-[#edf0f4]"
                            aria-label={`${progress}% average task progress`}
                          >
                            <div
                              className="h-full rounded-full bg-[#4e86e8]"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span>{progress}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(user.id)}
                          className="font-semibold text-[#4e86e8] hover:underline"
                        >
                          View details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedUser && (
        <section
          aria-labelledby="selected-user-heading"
          className="overflow-hidden rounded-xl border border-[#edf0f4] bg-white"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#f0f2f6] p-4">
            <div>
              <h2 id="selected-user-heading" className="text-sm font-bold">
                {selectedUser.name}
              </h2>
              <p className="mt-1 text-[11px] text-[#777d88]">
                @{selectedUser.username} · {selectedUser.email || "No email on file"}
              </p>
              <p className="mt-1 text-[10px] text-[#9da2aa]">
                User ID: {selectedUser.id}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUserId(null)}
              className="rounded-lg border border-[#e7eaf0] px-3 py-2 text-[10px] font-semibold text-[#616773]"
            >
              Close details
            </button>
          </div>

          {selectedTasks.length === 0 ? (
            <p className="p-6 text-center text-xs text-[#8e949e]">
              No tasks are assigned to this user yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-[#f0f2f6] text-[10px] text-[#8e949e]">
                  <tr>
                    <th scope="col" className="px-4 py-3">Task</th>
                    <th scope="col" className="px-4 py-3">Priority</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Progress</th>
                    <th scope="col" className="px-4 py-3">Due date</th>
                    <th scope="col" className="px-4 py-3">History</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedTasks.map((task) => (
                    <tr
                      key={task.id}
                      className="border-b border-[#f7f8fb] last:border-0"
                    >
                      <td className="max-w-[260px] px-4 py-3">
                        <p className="truncate font-semibold text-[#252a32]">
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="mt-1 truncate text-[10px] text-[#8e949e]">
                            {task.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${priorityStyles[task.priority]}`}>
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">{statusLabels[task.status]}</td>
                      <td className="px-4 py-3">{task.progress}%</td>
                      <td className="px-4 py-3">
                        {formatDateDMY(task.dueDate) || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => void openHistory(task)}
                          className="font-semibold text-[#4e86e8] hover:underline"
                        >
                          View history
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {selectedTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d2430]/25 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-history-heading"
        >
          <section className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="task-history-heading" className="text-base font-bold">
                  {selectedTask.title}
                </h2>
                <p className="mt-1 text-xs text-[#777d88]">
                  {selectedTask.progress}% complete · {statusLabels[selectedTask.status]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="text-xl text-[#8e949e]"
                aria-label="Close task history"
              >
                ×
              </button>
            </div>
            <div className="mt-5">
              <h3 className="mb-3 text-xs font-bold">Progress history</h3>
              {loadingHistory ? (
                <p className="rounded-lg bg-[#f8f9fc] p-4 text-xs text-[#8e949e]">
                  Loading history…
                </p>
              ) : historyError ? (
                <p role="alert" className="rounded-lg bg-[#fdf1f5] p-4 text-xs text-[#a93455]">
                  {historyError}
                </p>
              ) : history.length === 0 ? (
                <p className="rounded-lg bg-[#f8f9fc] p-4 text-xs text-[#8e949e]">
                  No progress updates yet.
                </p>
              ) : (
                <ol className="space-y-3">
                  {history.map((entry) => (
                    <li
                      key={entry.id}
                      className="border-l-2 border-[#dbe6fa] pl-3"
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] text-[#8e949e]">
                        <span className="font-semibold text-[#4e86e8]">
                          {entry.username || selectedUser?.username}
                        </span>
                        <span>{new Date(entry.updatedAt).toLocaleString()}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[#252a32]">
                        {entry.progress}% · {entry.status}
                      </p>
                      {entry.comment && (
                        <p className="mt-1 text-xs text-[#777d88]">
                          {entry.comment}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
