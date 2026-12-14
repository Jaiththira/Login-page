"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  calculateTaskEarnedPoints,
  DEFAULT_STATUS_PROGRESS,
  deriveProgressFromStatus,
  deriveStatusFromProgress,
  formatDateDMY,
  PRIORITY_WEIGHTS,
  type TaskPriority,
  type TaskStatus,
  type UserScoreSummary,
} from "@/lib/task-scoring";
import AccountMenu from "./AccountMenu";
import BackModuleButton from "./BackModuleButton";
import Sidebar, { ModuleIcon, TaskStatusIcon, type ModuleKey } from "./Sidebar";
import UserTaskDetails from "./UserTaskDetails";

type Filter = "all" | TaskStatus;

export type TaskItem = {
  id: string;
  title: string;
  description: string;
  projectName?: string;
  status: TaskStatus;
  priority: TaskPriority;
  progress: number;
  dueDate: string;
  assigneeId: string;
  assigneeUsername: string;
  assigneeName?: string;
  assignedByUsername: string;
  latestComment?: string;
  startDate?: string;
  assignedAt?: string;
  completedAt?: string;
  lastUpdated?: string;
  canDelete: boolean;
};

export type CompanyItem = {
  id: string;
  name: string;
  industry: string;
  tier: string;
  location: string;
  contact: string;
  revenue: string;
  employees: string;
};

type AccountOption = {
  id: string;
  username: string;
};

type Props = {
  username: string;
  isAdmin: boolean;
  userId: string;
  accounts: AccountOption[];
  initialTasks: TaskItem[];
  initialUserScores: UserScoreSummary[];
  initialFilter?: Filter;
  activeModule?: "dashboard" | "task";
  dbError?: string | null;
  companyRecords?: CompanyItem[];
};

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All Tasks" },
  { value: "pending", label: "Pending" },
  { value: "in-progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

const statusLabels: Record<TaskStatus, string> = {
  pending: "Pending",
  scheduled: "Pending",
  "in-progress": "In Progress",
  review: "In Progress",
  completed: "Completed",
};

const priorityBadgeStyles: Record<TaskPriority, string> = {
  high: "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
  medium: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  low: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
};

const statusIconStyles: Record<TaskStatus, string> = {
  pending: "bg-[var(--accent-soft)] text-[var(--accent)]",
  scheduled: "bg-[var(--accent-soft)] text-[var(--accent)]",
  "in-progress": "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)]",
  review: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  completed: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
};

const boardColumns: TaskStatus[] = [
  "pending",
  "in-progress",
  "completed",
];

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

function applyOptimisticScoreDelta(
  scores: UserScoreSummary[],
  oldTask: TaskItem,
  nextProgress: number,
  nextStatus: TaskStatus,
): UserScoreSummary[] {
  const oldPoints = calculateTaskEarnedPoints(oldTask.priority, oldTask.progress);
  const newPoints = calculateTaskEarnedPoints(oldTask.priority, nextProgress);
  const pointDelta = newPoints - oldPoints;
  const progressDelta = nextProgress - oldTask.progress;
  const completedDelta =
    (nextStatus === "completed" ? 1 : 0) -
    (oldTask.status === "completed" ? 1 : 0);

  return scores
    .map((entry) => {
      if (entry.id !== oldTask.assigneeId) return entry;
      const nextScore = Math.max(0, entry.score + pointDelta);
      const nextCompleted = Math.max(0, entry.completedTasks + completedDelta);
      const nextAvgProgress =
        entry.totalTasks > 0
          ? Math.round(
              Math.min(
                100,
                Math.max(
                  0,
                  (entry.avgProgress * entry.totalTasks + progressDelta) /
                    entry.totalTasks,
                ),
              ),
            )
          : 0;
      return {
        ...entry,
        score: nextScore,
        efficiency:
          entry.maxScore > 0
            ? Math.round((nextScore / entry.maxScore) * 100)
            : 0,
        avgProgress: nextAvgProgress,
        completedTasks: nextCompleted,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.avgProgress - a.avgProgress ||
        a.username.localeCompare(b.username),
    );
}

export default function TaskManager({
  username,
  isAdmin: hasAdminRole,
  userId,
  accounts,
  initialTasks,
  initialUserScores,
  initialFilter = "all",
  activeModule = "task",
  dbError,
  companyRecords = [],
}: Props) {
  const isAdmin = hasAdminRole;
  const [tasks, setTasks] = useState(initialTasks);
  const [userScores, setUserScores] = useState(initialUserScores);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectName, setProjectName] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("pending");
  const [progress, setProgress] = useState<number>(
    DEFAULT_STATUS_PROGRESS.pending,
  );
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState(userId);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [createOpen, setCreateOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [historyTask, setHistoryTask] = useState<TaskItem | null>(null);
  const [taskHistory, setTaskHistory] = useState<Array<{ id: string; username: string; status: string; progress: number; comment: string; updatedAt: string }>>([]);
  const [detailsTask, setDetailsTask] = useState<TaskItem | null>(null);
  const [reminderPreferences, setReminderPreferences] = useState({
    timeZone: "UTC",
    remindersEnabled: true,
    reminderDays: 2,
  });
  const [reminderLoadError, setReminderLoadError] = useState("");

  const progressTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});

  useEffect(() => {
    const timers = progressTimersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refreshTasks = async () => {
      try {
        const response = await fetch("/api/tasks", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json() as { tasks?: Array<Record<string, unknown>> };
        if (!active || !Array.isArray(data.tasks)) return;
        setTasks(data.tasks.map((task) => ({
          id: String(task.id), title: String(task.title ?? ""), description: String(task.description ?? ""),
          projectName: String(task.projectName ?? ""),
          status: task.status as TaskStatus, priority: task.priority as TaskPriority,
          progress: Number(task.progress ?? 0), dueDate: String(task.dueDate ?? ""),
          assigneeId: String(task.assigneeId ?? ""), assigneeUsername: String(task.assigneeUsername ?? ""),
          assigneeName: String(task.assigneeName ?? task.assigneeUsername ?? ""),
          assignedByUsername: String(task.assignedByUsername ?? "admin"), canDelete: true,
          latestComment: String(task.latestComment ?? ""), startDate: String(task.startDate ?? ""),
          assignedAt: String(task.assignedAt ?? task.createdAt ?? ""), lastUpdated: String(task.lastUpdated ?? ""),
          completedAt: String(task.completedAt ?? ""),
        })));
      } catch { /* Keep the last successful task snapshot. */ }
    };
    const timer = window.setInterval(refreshTasks, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) return;
    let active = true;
    fetch("/api/user/preferences")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load reminder settings.");
        if (active) setReminderPreferences(result);
      })
      .catch(() => {
        if (active) setReminderLoadError("Reminder settings could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const dueReminders = useMemo(() => {
    if (isAdmin || !reminderPreferences.remindersEnabled) return [];
    const dateParts = new Intl.DateTimeFormat("en-US", {
      timeZone: reminderPreferences.timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const datePart = (type: string) => dateParts.find((part) => part.type === type)?.value ?? "";
    const today = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
    const todayDate = new Date(`${today}T00:00:00.000Z`);
    return tasks
      .filter((task) => task.status !== "completed" && task.dueDate)
      .map((task) => {
        const dueDate = new Date(`${task.dueDate}T00:00:00.000Z`);
        return {
          task,
          daysRemaining: Math.round((dueDate.getTime() - todayDate.getTime()) / 86400000),
        };
      })
      .filter(({ daysRemaining }) =>
        daysRemaining < 0 || daysRemaining <= reminderPreferences.reminderDays,
      )
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [isAdmin, reminderPreferences, tasks]);

  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) => {
        const matchesFilter = filter === "all" ? true : task.status === filter;
        const query = searchTerm.trim().toLowerCase();
        const matchesSearch =
          !query ||
          task.title.toLowerCase().includes(query) ||
          task.description.toLowerCase().includes(query) ||
          task.assigneeUsername.toLowerCase().includes(query);
        return matchesFilter && matchesSearch;
      }),
    [tasks, filter, searchTerm],
  );

  const myScore = useMemo<UserScoreSummary>(
    () =>
      userScores.find((entry) => entry.id === userId) ?? {
        id: userId,
        username,
        score: 0,
        maxScore: 0,
        efficiency: 0,
        avgProgress: 0,
        totalTasks: 0,
        completedTasks: 0,
      },
    [userScores, userId, username],
  );

  const teamStats = useMemo(() => {
    const activeUsers = userScores.filter((entry) => entry.totalTasks > 0);
    const totalScore = userScores.reduce((sum, entry) => sum + entry.score, 0);
    const avgTeamProgress = activeUsers.length
      ? Math.round(
          activeUsers.reduce((sum, entry) => sum + entry.avgProgress, 0) /
            activeUsers.length,
        )
      : 0;
    const topUser = userScores[0] ?? null;
    return { totalScore, avgTeamProgress, topUser, userCount: userScores.length };
  }, [userScores]);

  function openCreateModal(targetAssignee: string, initialStatus: TaskStatus = "pending") {
    setErrorMessage("");
    setAssigneeId(targetAssignee);
    setStatus(initialStatus);
    setProgress(DEFAULT_STATUS_PROGRESS[initialStatus]);
    setCreateOpen(true);
  }

  async function addTask(event: React.FormEvent<HTMLFormElement>) {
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
          projectName,
          priority,
          dueDate,
          startDate,
          ...(isAdmin ? { status, progress, assigneeId } : {}),
        }),
      });
      if (!response.ok) {
        setErrorMessage(await getErrorMessage(response));
        return false;
      }

      const data = (await response.json()) as {
        tasks?: TaskItem[];
        userScores?: UserScoreSummary[];
      };
      if (Array.isArray(data.tasks) && data.tasks.length > 0) {
        const created = data.tasks.map((task) => ({
          ...task,
          assignedByUsername: username,
        }));
        setTasks((current) => [...created, ...current]);
      }
      if (Array.isArray(data.userScores)) {
        setUserScores(data.userScores);
      }

      setTitle("");
      setDescription("");
      setProjectName("");
      setPriority("medium");
      setStatus("pending");
      setProgress(DEFAULT_STATUS_PROGRESS.pending);
      setStartDate(new Date().toISOString().slice(0, 10));
      setDueDate("");
      setAssigneeId(userId);
      setSuccessMessage(
        isAdmin
          ? "Task created and assigned successfully."
          : "Task created and assigned to your account.",
      );
      window.setTimeout(() => setSuccessMessage(""), 4000);
      return true;
    } catch {
      setErrorMessage("Could not connect to the server. Please try again.");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function persistTaskUpdate(
    taskId: string,
    payload: { status?: TaskStatus; progress?: number; comment?: string },
  ) {
    setErrorMessage("");
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setErrorMessage(await getErrorMessage(response));
        return;
      }
      const data = (await response.json()) as {
        task?: { id: string; status: TaskStatus; progress: number };
        userScores?: UserScoreSummary[];
      };
      if (data.task) {
        setTasks((current) =>
          current.map((item) =>
            item.id === taskId
              ? {
                  ...item,
                  status: data.task!.status,
                  progress: data.task!.progress,
                  latestComment: payload.comment ?? item.latestComment,
                }
              : item,
          ),
        );
      }
      if (Array.isArray(data.userScores)) {
        setUserScores(data.userScores);
      }
    } catch {
      setErrorMessage("Could not connect to the server. Please try again.");
    }
  }

  async function openTaskHistory(task: TaskItem) {
    setHistoryTask(task);
    const response = await fetch(`/api/tasks/${task.id}/history`, { cache: "no-store" });
    if (response.ok) {
      const data = await response.json() as { history?: typeof taskHistory };
      setTaskHistory(data.history ?? []);
    }
  }

  function updateStatus(task: TaskItem, nextStatus: TaskStatus) {
    const nextProgress = deriveProgressFromStatus(nextStatus, task.progress);
    setTasks((current) =>
      current.map((item) =>
        item.id === task.id
          ? { ...item, status: nextStatus, progress: nextProgress }
          : item,
      ),
    );
    setUserScores((current) =>
      applyOptimisticScoreDelta(current, task, nextProgress, nextStatus),
    );
    void persistTaskUpdate(task.id, { status: nextStatus });
  }

  function updateOwnProgress(task: TaskItem, rawProgress: number) {
    const nextProgress = Math.round(Math.min(100, Math.max(0, rawProgress)));
    const nextStatus = deriveStatusFromProgress(nextProgress, task.status);

    setTasks((current) =>
      current.map((item) =>
        item.id === task.id
          ? { ...item, progress: nextProgress, status: nextStatus }
          : item,
      ),
    );
    setUserScores((current) =>
      applyOptimisticScoreDelta(current, task, nextProgress, nextStatus),
    );

    if (progressTimersRef.current[task.id]) {
      clearTimeout(progressTimersRef.current[task.id]);
    }
    progressTimersRef.current[task.id] = setTimeout(() => {
      delete progressTimersRef.current[task.id];
      void persistTaskUpdate(task.id, { progress: nextProgress });
    }, 180);
  }

  async function deleteTask(id: string) {
    setErrorMessage("");
    try {
      const response = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setErrorMessage(await getErrorMessage(response));
        return;
      }
      const data = (await response.json()) as {
        userScores?: UserScoreSummary[];
      };
      setTasks((current) => current.filter((task) => task.id !== id));
      if (Array.isArray(data.userScores)) {
        setUserScores(data.userScores);
      }
    } catch {
      setErrorMessage("Could not connect to the server. Please try again.");
    }
  }

  const statusOptions = Object.entries(statusLabels).filter(([value]) => value !== "scheduled" && value !== "review");

  const priorityCounts = {
    high: tasks.filter((task) => task.priority === "high").length,
    medium: tasks.filter((task) => task.priority === "medium").length,
    low: tasks.filter((task) => task.priority === "low").length,
  };
  const taskCounts = {
    total: tasks.length,
    pending: tasks.filter((task) => task.status === "pending" || task.status === "scheduled").length,
    inProgress: tasks.filter((task) => task.status === "in-progress").length,
    review: tasks.filter((task) => task.status === "review").length,
    completed: tasks.filter((task) => task.status === "completed").length,
  };
  const totalPriority = tasks.length || 1;

  const moduleSummaries = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const withDueDate = tasks.filter((t) => Boolean(t.dueDate));
    const overdueCount = withDueDate.filter(
      (t) => t.status !== "completed" && new Date(`${t.dueDate}T00:00:00`) < today,
    ).length;
    const upcomingCount = withDueDate.filter(
      (t) => t.status !== "completed" && new Date(`${t.dueDate}T00:00:00`) >= today,
    ).length;
    const notesCount = tasks.filter((t) => t.description.trim().length > 0).length;
    const myTasksCount = tasks.filter((t) => t.assigneeId === userId).length;

    const items: Array<{
      key: ModuleKey;
      label: string;
      href: string;
      iconColor: string;
      badge: string;
      badgeStyle: string;
      headline: string;
      detail: string;
    }> = [
      {
        key: "task",
        label: "Task",
        href: "/task-overview",
        iconColor: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
        badge: `${taskCounts.completed}/${taskCounts.total} done`,
        badgeStyle: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
        headline: `${taskCounts.total} total tasks`,
        detail: `${taskCounts.inProgress} in progress · ${taskCounts.pending} pending`,
      },
      {
        key: "calendar",
        label: "Calendar",
        href: "/calendar",
        iconColor: "bg-[var(--accent-soft)] text-[var(--accent)]",
        badge: overdueCount > 0 ? `${overdueCount} overdue` : "On track",
        badgeStyle:
          overdueCount > 0
            ? "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]"
            : "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
        headline: `${withDueDate.length} scheduled dates`,
        detail: `${upcomingCount} upcoming · ${overdueCount} past due deadline`,
      },
      {
        key: "reports",
        label: "Reports",
        href: "/reports",
        iconColor: "bg-[var(--badge-violet-bg)] text-[var(--badge-violet-text)]",
        badge: `${myScore.efficiency}% efficiency`,
        badgeStyle: "bg-[var(--badge-violet-bg)] text-[var(--badge-violet-text)]",
        headline: `${teamStats.totalScore} team pts`,
        detail: teamStats.topUser
          ? `Top scorer: ${teamStats.topUser.username} (${teamStats.topUser.score} pts)`
          : "Team progress & score breakdown",
      },
      {
        key: "analytics",
        label: "Analytics",
        href: "/analytics",
        iconColor: "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)]",
        badge: `${teamStats.avgTeamProgress}% avg`,
        badgeStyle: "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)]",
        headline: `${priorityCounts.high} high priority`,
        detail: `${priorityCounts.medium} medium · ${priorityCounts.low} low priority tasks`,
      },
      {
        key: "leads",
        label: "Leads",
        href: "/leads",
        iconColor: "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
        badge: "Ready",
        badgeStyle: "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
        headline: "Lead pipeline",
        detail: "Track prospective customers & follow-ups",
      },
      {
        key: "companies",
        label: "Companies",
        href: "/companies",
        iconColor: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
        badge: `${companyRecords.length} companies`,
        badgeStyle: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
        headline: `${companyRecords.length} companies`,
        detail: "Organize company & team account records",
      },
      {
        key: "notes",
        label: "Notes",
        href: "/notes",
        iconColor: "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
        badge: `${notesCount} notes`,
        badgeStyle: "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
        headline: `${notesCount} task descriptions`,
        detail: "Shared task notes & team documentation",
      },
      {
        key: "integrations",
        label: "Integrations",
        href: "/integrations",
        iconColor: "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
        badge: dbError ? "Check DB" : "Connected",
        badgeStyle: dbError
          ? "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]"
          : "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
        headline: "MongoDB & Auth",
        detail: dbError
          ? "Database sync warning — check connection"
          : "MongoDB Atlas & JWT session active",
      },
      {
        key: "inbox",
        label: "Inbox",
        href: "/inbox",
        iconColor: "bg-[var(--badge-neutral-bg)] text-[var(--badge-neutral-text)]",
        badge: `${myTasksCount} yours`,
        badgeStyle: "bg-[var(--accent-soft)] text-[var(--accent-strong)]",
        headline: `${myTasksCount} assigned to you`,
        detail: `${taskCounts.completed} tasks completed`,
      },
    ];

    return items;
  }, [
    tasks,
    userId,
    taskCounts.completed,
    taskCounts.total,
    taskCounts.inProgress,
    taskCounts.pending,
    myScore.efficiency,
    teamStats.totalScore,
    teamStats.topUser,
    teamStats.avgTeamProgress,
    priorityCounts.high,
    priorityCounts.medium,
    priorityCounts.low,
    companyRecords.length,
    dbError,
  ]);

  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar
        activeModule={activeModule}
        activeStatus={filter === "all" ? undefined : filter}
        isAdmin={isAdmin}
        navigationMode={isAdmin ? "admin" : "user"}
      />

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-header)] px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div className="flex items-center gap-3">
            <BackModuleButton
              fallbackHref={
                activeModule === "dashboard"
                  ? "/"
                  : filter === "all"
                    ? "/dashboard"
                    : "/"
              }
            />
            <h1 className="text-base font-bold">
              {activeModule === "dashboard"
                ? "Dashboard"
                : filter === "all"
                  ? "Assigned Tasks"
                  : statusLabels[filter]}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {activeModule === "dashboard" && (
              <div
                className="hidden items-center gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-strong)] sm:flex"
                title="Your dynamic score updates live with task progress"
              >
                <span>★ Dynamic Score:</span>
                <span>{myScore.score} pts</span>
                <span className="rounded bg-[var(--bg-card-solid)] px-1.5 py-0.5 text-[10px] text-[var(--text-heading)]">
                  {myScore.efficiency}%
                </span>
              </div>
            )}
            <label className="hidden h-9 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 sm:flex">
              <span className="text-[var(--text-faint)]">⌕</span>
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search"
                className="w-20 bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
              />
            </label>
            <AccountMenu username={username} showWorkspaceLinks={false} />
          </div>
        </header>

        <div className="dashboard-content p-4 sm:p-6 lg:p-7">
          {dbError && (
            <div className="mb-6 rounded-2xl border border-[var(--notice-warn-border)] bg-[var(--notice-warn-bg)] p-4 text-[var(--notice-warn-title)] shadow-sm">
              <div className="flex items-start gap-3">
                <span className="text-xl">⚠️</span>
                <div>
                  <h3 className="font-semibold text-sm">MongoDB Atlas Connection Notice</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--notice-warn-text)]">
                    Could not sync with MongoDB Atlas: <code className="rounded bg-[var(--badge-warn-bg)] px-1 py-0.5 text-[var(--badge-warn-text)]">{dbError}</code>
                  </p>
                  <p className="mt-2 text-xs text-[var(--notice-warn-text)]">
                    <strong>Action required:</strong> In your <a href="https://cloud.mongodb.com" target="_blank" rel="noopener noreferrer" className="underline font-semibold">MongoDB Atlas Dashboard</a>, go to <strong>Network Access</strong> → <strong>Add IP Address</strong> → select <strong>Allow Access from Anywhere (0.0.0.0/0)</strong> or add your current IP address.
                  </p>
                </div>
              </div>
            </div>
          )}
          {activeModule === "dashboard" && !isAdmin && (
            <section
              aria-label="Your modules summary"
              className="dashboard-panel mb-5"
            >
              <div className="mb-3">
                <h2 className="text-xs font-bold text-[var(--text-heading)]">Your Modules</h2>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Quick access to your assigned work and personal calendar.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {moduleSummaries
                  .filter((mod) => mod.key === "task" || mod.key === "calendar")
                  .map((mod) => {
                    const label = mod.key === "task" ? "My Tasks" : mod.label;
                    return (
                      <Link
                        key={mod.key}
                        href={mod.href}
                        className="dashboard-card group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-md"
                      >
                        <div>
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`grid size-9 shrink-0 place-items-center rounded-lg ${mod.iconColor}`}
                              >
                                <ModuleIcon module={mod.key} className="size-4" />
                              </span>
                              <span className="text-xs font-bold text-[var(--text-heading)] group-hover:text-[var(--accent)]">
                                {label}
                              </span>
                            </div>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${mod.badgeStyle}`}
                            >
                              {mod.badge}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-[var(--text-heading)]">{mod.headline}</p>
                          <p className="mt-1 text-[11px] leading-4 text-[var(--text-body)]">{mod.detail}</p>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-[var(--border-divider)] pt-2.5 text-[10px] font-semibold text-[var(--text-muted)] group-hover:text-[var(--accent)]">
                          <span>Open {label}</span>
                          <span className="transition-transform group-hover:translate-x-0.5">→</span>
                        </div>
                      </Link>
                    );
                  })}
              </div>
            </section>
          )}

          {activeModule === "dashboard" && isAdmin && (
            <>
              {/* All Modules Summary */}
              <section
                aria-label="All modules summary"
                className="dashboard-panel mb-5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-bold text-[var(--text-heading)]">All Modules Summary</h2>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Live overview across every workspace module — click any card to open.
                    </p>
                  </div>
                  <Link
                    href="/modules"
                    className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                  >
                    Browse all modules →
                  </Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {moduleSummaries.map((mod) => (
                    <Link
                      key={mod.key}
                      href={mod.href}
                      className="dashboard-card group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-md"
                    >
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`grid size-9 shrink-0 place-items-center rounded-lg ${mod.iconColor}`}
                            >
                              <ModuleIcon module={mod.key} className="size-4" />
                            </span>
                            <span className="text-xs font-bold text-[var(--text-heading)] group-hover:text-[var(--accent)]">
                              {mod.label}
                            </span>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${mod.badgeStyle}`}
                          >
                            {mod.badge}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[var(--text-heading)]">{mod.headline}</p>
                        <p className="mt-1 text-[11px] leading-4 text-[var(--text-body)]">{mod.detail}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[var(--border-divider)] pt-2.5 text-[10px] font-semibold text-[var(--text-muted)] group-hover:text-[var(--accent)]">
                        <span>Open {mod.label}</span>
                        <span className="transition-transform group-hover:translate-x-0.5">→</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>

              {isAdmin && companyRecords.length > 0 && (
                <section
                  aria-label="Company directory"
                  className="dashboard-panel mb-5"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xs font-bold text-[var(--text-heading)]">Companies</h2>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        All company accounts available from the Companies module.
                      </p>
                    </div>
                    <Link
                      href="/companies"
                      className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                    >
                      View all companies →
                    </Link>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {companyRecords.map((company) => (
                      <Link
                        key={company.id}
                        href="/companies"
                        className="dashboard-card group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 transition hover:-translate-y-0.5 hover:border-[var(--accent-border)] hover:shadow-md"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-xs font-bold text-[var(--text-heading)] group-hover:text-[var(--accent)]">
                              {company.name}
                            </h3>
                            <p className="mt-1 truncate text-[10px] text-[var(--text-body)]">
                              {company.industry || "Company"}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-[var(--badge-warn-bg)] px-2 py-0.5 text-[9px] font-semibold capitalize text-[var(--badge-warn-text)]">
                            {company.tier}
                          </span>
                        </div>
                        <div className="mt-3 space-y-1 border-t border-[var(--border-divider)] pt-2.5 text-[10px] text-[var(--text-body)]">
                          <p className="truncate">{company.location || "Location not set"}</p>
                          <p className="truncate">{company.contact ? `Contact: ${company.contact}` : "No contact listed"}</p>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span>{company.revenue || "Revenue not set"}</span>
                            <span>{company.employees || "0"} staff</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              <section
                aria-label="Task summary"
                className="dashboard-panel mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
              >
                {[
                  {
                    label: "Total Tasks",
                    count: taskCounts.total,
                    icon: "▦",
                    color: "text-[var(--accent)]",
                  },
                  {
                    label: "Pending Tasks",
                    count: taskCounts.pending,
                    icon: "◷",
                    color: "text-[var(--badge-warn-text)]",
                  },
                  {
                    label: "In Progress",
                    count: taskCounts.inProgress,
                    icon: "↗",
                    color: "text-[var(--badge-info-text)]",
                  },
                  {
                    label: "Completed Tasks",
                    count: taskCounts.completed,
                    icon: "✓",
                    color: "text-[var(--badge-success-text)]",
                  },
                ].map(({ label, count, icon, color }) => (
                  <article
                    key={label}
                    className="dashboard-card rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-[var(--text-body)]">{label}</p>
                      <span className={`text-lg ${color}`} aria-hidden="true">
                        {icon}
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-bold text-[var(--text-heading)]">{count}</p>
                  </article>
                ))}
              </section>

              <section
                aria-label="Assigned users progress and status"
                className="dashboard-panel mb-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-bold text-[var(--text-heading)]">
                      Assigned Users — Progress &amp; Status
                    </h2>
                    <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                      Update progress and status for tasks assigned to users; dynamic scores recalculate automatically.
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent)]">
                    {filteredTasks.length} assigned task
                    {filteredTasks.length === 1 ? "" : "s"}
                  </span>
                </div>

                {filteredTasks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[var(--border-subtle)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
                    No tasks match the current filter.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredTasks.map((task) => {
                      const earnedPoints = calculateTaskEarnedPoints(
                        task.priority,
                        task.progress,
                      );
                      const maxPoints = PRIORITY_WEIGHTS[task.priority];
                      return (
                        <div
                          key={`dash-${task.id}`}
                          className="dashboard-card grid items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle-alt)] p-3 md:grid-cols-[1.5fr_1fr_1.4fr_150px]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`grid size-8 shrink-0 place-items-center rounded-lg ${statusIconStyles[task.status]}`}
                            >
                              <TaskStatusIcon
                                status={task.status}
                                className="size-4"
                              />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[var(--text-heading)]">
                                {task.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px]">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${priorityBadgeStyles[task.priority]}`}
                                >
                                  {task.priority[0].toUpperCase() +
                                    task.priority.slice(1)}
                                </span>
                                <span className="font-semibold text-[var(--accent)]">
                                  +{earnedPoints}/{maxPoints} pts
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[10px] font-bold text-[var(--accent)]">
                              {task.assigneeUsername.slice(0, 2).toUpperCase()}
                            </span>
                            <span className="truncate text-xs font-medium">
                              {task.assigneeUsername}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <div className="mb-1 flex items-center justify-between text-[10px]">
                              <span className="text-[var(--text-body)]">Progress</span>
                              <span className="font-semibold text-[var(--text-heading)]">
                                {task.progress}%
                              </span>
                            </div>
                            {!isAdmin && <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={task.progress}
                              aria-label={`Dashboard progress for ${task.title}`}
                              onChange={(event) =>
                                updateOwnProgress(
                                  task,
                                  Number(event.target.value),
                                )
                              }
                              className="h-3 w-full cursor-pointer accent-[var(--accent-solid)]"
                            />}
                            {isAdmin && <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-track)]"><div className="h-full rounded-full bg-[var(--accent-solid)]" style={{ width: `${task.progress}%` }} /></div>}
                          </div>

                          {!isAdmin && <select
                            aria-label={`Dashboard status for ${task.title}`}
                            value={task.status}
                            onChange={(event) =>
                              updateStatus(
                                task,
                                event.target.value as TaskStatus,
                              )
                            }
                            className="h-8 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 text-[11px] text-[var(--text-secondary)]"
                          >
                            {statusOptions.map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {successMessage && (
            <p className="mb-4 rounded-lg bg-[var(--badge-success-bg)] px-4 py-3 text-xs font-semibold text-[var(--badge-success-text)]">
              {successMessage}
            </p>
          )}
          {errorMessage && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-[var(--badge-danger-bg)] px-4 py-3 text-xs text-[var(--badge-danger-text)]"
            >
              {errorMessage}
            </p>
          )}

          {activeModule === "dashboard" && (
            <section className="dashboard-panel mb-5 grid gap-4 xl:grid-cols-[1.05fr_1fr_0.9fr]">
            <div className="dashboard-card rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
              <h2 className="mb-5 text-xs font-bold text-[var(--text-heading)]">Priority Overview</h2>
              <div className="mb-4 grid grid-cols-3 gap-2">
                {[
                  ["high", "High", priorityCounts.high, "#ed5c83"],
                  ["medium", "Medium", priorityCounts.medium, "#f3aa43"],
                  ["low", "Low", priorityCounts.low, "#2bbdb1"],
                ].map(([key, label, count, color]) => (
                  <div
                    key={String(key)}
                    className="border-r border-[var(--border-divider)] last:border-0"
                  >
                    <div className="mb-1 flex items-baseline gap-2">
                      <span
                        className="size-2.5 rounded-[2px]"
                        style={{ background: String(color) }}
                      />
                      <strong className="text-[23px] leading-none text-[var(--text-heading)]">
                        {String(count)}
                      </strong>
                    </div>
                    <p className="pl-5 text-[10px] text-[var(--text-muted)]">
                      {String(label)}
                    </p>
                  </div>
                ))}
              </div>
              <div
                className="h-9 w-full border-y border-[var(--border-divider)]"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(90deg, #ed5c83 0 2px, transparent 2px 5px, #f3aa43 5px 7px, transparent 7px 10px, #2bbdb1 10px 12px, transparent 12px 15px)",
                  backgroundSize: "100% 100%",
                  opacity: tasks.length ? 1 : 0.35,
                }}
              />
              <div className="mt-3 grid grid-cols-3 text-[9px] text-[var(--text-faint)]">
                <span>
                  {totalPriority
                    ? Math.round((priorityCounts.high / totalPriority) * 100)
                    : 0}
                  %
                  <br />
                  High Priority
                </span>
                <span>
                  {totalPriority
                    ? Math.round((priorityCounts.medium / totalPriority) * 100)
                    : 0}
                  %
                  <br />
                  Medium Priority
                </span>
                <span>
                  {totalPriority
                    ? Math.round((priorityCounts.low / totalPriority) * 100)
                    : 0}
                  %
                  <br />
                  Low Priority
                </span>
              </div>
            </div>

            <div className="dashboard-card rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
              <h2 className="mb-4 text-xs font-bold text-[var(--text-heading)]">
                Progress Status Overview
              </h2>
              <div className="flex items-center gap-5">
                <div
                  className="relative size-28 shrink-0 rounded-full"
                  style={{
                    background: `conic-gradient(#4f86e8 0 ${(taskCounts.pending / totalPriority) * 100}%, #35a8db ${(taskCounts.pending / totalPriority) * 100}% ${((taskCounts.pending + taskCounts.inProgress) / totalPriority) * 100}%, #22bba8 ${((taskCounts.pending + taskCounts.inProgress) / totalPriority) * 100}% 100%)`,
                  }}
                >
                  <div className="absolute inset-[20px] rounded-full bg-[var(--bg-card-solid)]" />
                  <div className="absolute inset-0 grid place-items-center text-center">
                    <div>
                      <strong className="text-lg text-[var(--text-heading)]">{tasks.length}</strong>
                      <br />
                      <span className="text-[9px] text-[var(--text-faint)]">Tasks</span>
                    </div>
                  </div>
                </div>
                <div className="flex-1 space-y-3 text-[10px]">
                  {boardColumns.map((columnStatus, index) => {
                    const count = tasks.filter(
                      (task) => task.status === columnStatus,
                    ).length;
                    const colors = [
                      "#4f86e8",
                      "#35a8db",
                      "#f1ad42",
                      "#22bba8",
                    ];
                    return (
                      <div
                        key={columnStatus}
                        className="flex items-center justify-between"
                      >
                        <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                          <i
                            className="size-2 rounded-sm"
                            style={{ background: colors[index] }}
                          />
                          {statusLabels[columnStatus]}
                        </span>
                        <span className="text-[var(--text-faint)]">{count} tasks</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-1">
              <div className="dashboard-card rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-[var(--text-body)]">
                    Your Dynamic Score
                  </p>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9px] font-semibold text-[var(--accent)]">
                    {myScore.efficiency}% score
                  </span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <strong className="text-3xl text-[var(--text-heading)]">{myScore.score}</strong>
                    <span className="ml-1 text-[10px] text-[var(--text-faint)]">
                      / {myScore.maxScore} pts
                    </span>
                  </div>
                  <span className="mb-1 rounded-full bg-[var(--badge-success-bg)] px-2 py-1 text-[9px] font-semibold text-[var(--badge-success-text)]">
                    {myScore.avgProgress}% avg progress
                  </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--bg-track)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent-solid)] transition-all duration-200"
                    style={{ width: `${myScore.efficiency}%` }}
                  />
                </div>
                <p className="mt-2 text-[9px] text-[var(--text-faint)]">
                  {myScore.completedTasks} of {myScore.totalTasks} assigned
                  tasks completed
                </p>
              </div>

              <div className="dashboard-card rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[11px] font-semibold text-[var(--text-body)]">
                    Team Dynamic Score
                  </p>
                  <span className="rounded-full bg-[var(--badge-success-bg)] px-2 py-0.5 text-[9px] font-semibold text-[var(--badge-success-text)]">
                    {teamStats.userCount} users
                  </span>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <strong className="text-3xl text-[var(--text-heading)]">{teamStats.totalScore}</strong>
                    <span className="ml-1 text-[10px] text-[var(--text-faint)]">
                      total pts
                    </span>
                  </div>
                  <span className="mb-1 rounded-full bg-[var(--accent-soft)] px-2 py-1 text-[9px] font-semibold text-[var(--accent)]">
                    {teamStats.avgTeamProgress}% avg
                  </span>
                </div>
                <p className="mt-3 text-[9px] text-[var(--text-faint)]">
                  {teamStats.topUser && teamStats.topUser.score > 0
                    ? `Top scorer: ${teamStats.topUser.username} (${teamStats.topUser.score} pts)`
                    : "Update task progress to earn live points"}
                </p>
              </div>
            </div>
            </section>
          )}

          {!isAdmin && activeModule === "task" && (
            <section className="mb-4 rounded-xl border border-[var(--notice-warn-border)] bg-[var(--notice-warn-bg)] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xs font-bold text-[var(--notice-warn-title)]">Due-date reminders</h2>
                  <p className="mt-1 text-[10px] text-[var(--notice-warn-text)]">
                    {reminderLoadError ||
                      (reminderPreferences.remindersEnabled
                        ? dueReminders.length
                          ? `${dueReminders.length} task${dueReminders.length === 1 ? "" : "s"} need your attention.`
                          : "No overdue or upcoming tasks in your reminder window."
                        : "Reminders are turned off in your preferences.")}
                  </p>
                </div>
                <Link href="/users/preferences" className="shrink-0 text-[10px] font-semibold text-[var(--notice-warn-title)] hover:underline">
                  Settings
                </Link>
              </div>
              {reminderPreferences.remindersEnabled && dueReminders.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {dueReminders.slice(0, 4).map(({ task, daysRemaining }) => (
                    <li key={task.id}>
                      <button type="button" onClick={() => setDetailsTask(task)} className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1 text-left text-[10px] hover:bg-[var(--badge-warn-bg)]">
                        <span className="min-w-0 truncate font-medium text-[var(--notice-warn-title)]">{task.title}</span>
                        <span className="shrink-0 text-[var(--notice-warn-text)]">
                          {daysRemaining < 0
                            ? `${Math.abs(daysRemaining)} day${daysRemaining === -1 ? "" : "s"} overdue`
                            : daysRemaining === 0
                              ? "Due today"
                              : `Due in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 sm:w-[230px]">
              <span className="text-[var(--text-faint)]">⌕</span>
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search here..."
                className="w-full bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)]"
              />
            </label>
            <div className="ml-auto flex flex-wrap gap-1">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={`h-9 rounded-lg px-3 text-[11px] transition ${
                    filter === item.value
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-strong)]"
                      : "text-[var(--text-body)] hover:bg-[var(--bg-card)] hover:text-[var(--text-heading)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {activeModule === "task" && !isAdmin && (
            <section aria-label="Assigned tasks" className="overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] shadow-[0_3px_14px_rgba(27,43,67,.025)]">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h2 className="text-xs font-bold text-[var(--text-heading)]">Assigned Tasks</h2>
                  <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">Your name, task details, and assignment dates.</p>
                </div>
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent)]">
                  {filteredTasks.length} task{filteredTasks.length === 1 ? "" : "s"}
                </span>
              </div>
              {filteredTasks.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-[var(--text-muted)]">No tasks match the current filter.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1180px] text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-divider)] bg-[var(--bg-subtle-alt)] text-left text-[10px] font-semibold text-[var(--text-muted)]">
                        <th className="px-3 py-3">User Name</th>
                        <th className="px-3 py-3">Task Title</th>
                        <th className="px-3 py-3">Description</th>
                        <th className="px-3 py-3">Assigned Date</th>
                        <th className="px-3 py-3">Due Date</th>
                        <th className="px-3 py-3">Priority</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3">Progress</th>
                        <th className="px-3 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTasks.map((task) => (
                        <tr key={task.id} className="border-b border-[var(--border-divider)] last:border-0 align-top hover:bg-[var(--bg-subtle)]">
                          <td className="px-3 py-3">
                            <p className="font-semibold text-[var(--accent)]">{task.assigneeName || task.assigneeUsername || username}</p>
                            <p className="mt-0.5 text-[10px] text-[var(--text-faint)]">@{task.assigneeUsername || username}</p>
                          </td>
                          <td className="max-w-[200px] px-3 py-3 font-semibold text-[var(--text-heading)]">{task.title}</td>
                          <td className="max-w-[260px] px-3 py-3 text-[11px] leading-4 text-[var(--text-body)]">
                            <p className="line-clamp-2">{task.description || "—"}</p>
                            {task.latestComment && <p className="mt-1 line-clamp-1 text-[10px] text-[var(--text-faint)]">Latest update: {task.latestComment}</p>}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-[11px] text-[var(--text-secondary)]">
                            {task.assignedAt ? formatDateDMY(task.assignedAt.slice(0, 10)) : "—"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-[11px] font-medium text-[var(--text-secondary)]">
                            {task.dueDate ? formatDateDMY(task.dueDate) : "—"}
                          </td>
                          <td className="px-3 py-3">
                            <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${priorityBadgeStyles[task.priority]}`}>
                              {task.priority}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <select
                              aria-label={`Status for ${task.title}`}
                              value={task.status}
                              onChange={(event) => updateStatus(task, event.target.value as TaskStatus)}
                              className="h-8 min-w-28 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 text-[10px] text-[var(--text-secondary)]"
                            >
                              {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                          </td>
                          <td className="min-w-32 px-3 py-3">
                            <div className="mb-1 flex items-center justify-between text-[10px]">
                              <span className="font-semibold text-[var(--text-secondary)]">{task.progress}%</span>
                              <span className="text-[var(--accent)]">+{calculateTaskEarnedPoints(task.priority, task.progress)}/{PRIORITY_WEIGHTS[task.priority]} pts</span>
                            </div>
                            <div className="mb-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-track)]">
                              <div className="h-full rounded-full bg-[var(--accent-solid)] transition-all duration-150" style={{ width: `${task.progress}%` }} />
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={task.progress}
                              aria-label={`Progress for ${task.title}`}
                              onChange={(event) => updateOwnProgress(task, Number(event.target.value))}
                              className="h-3 w-full cursor-pointer accent-[var(--accent-solid)]"
                            />
                          </td>
                          <td className="min-w-40 px-3 py-3">
                            <div className="mb-2 flex gap-2">
                              <button type="button" onClick={() => setDetailsTask(task)} className="text-[10px] font-medium text-[var(--accent)] hover:underline">Details</button>
                              <button type="button" onClick={() => void openTaskHistory(task)} className="text-[10px] font-medium text-[var(--accent)] hover:underline">History</button>
                            </div>
                            <TaskCommentBox
                              onSubmit={(comment) => void persistTaskUpdate(task.id, { progress: task.progress, comment })}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {(activeModule !== "task" || isAdmin) && <section
            className={
              filter === "all"
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
                : "space-y-4"
            }
          >
            {(filter === "all" ? boardColumns : [filter]).map((column) => {
              const columnTasks = filteredTasks.filter(
                (task) => task.status === column,
              );
              return (
                <div key={column} className="rounded-lg">
                  <div className="mb-3 flex h-9 items-center gap-2 rounded-lg bg-[var(--bg-muted)] px-3 text-xs font-semibold text-[var(--text-heading)]">
                    <span className="text-[var(--text-body)]">
                      {column === "pending"
                        ? "▦"
                        : column === "in-progress"
                          ? "◷"
                          : "▢"}
                    </span>
                    <span>{statusLabels[column]}</span>
                    <span className="text-[10px] text-[var(--text-faint)]">
                      {columnTasks.length}
                    </span>
                    {column === "pending" && filter === "pending" && (
                      <div className="ml-3 hidden items-center gap-1.5 sm:flex">
                        {(["in-progress", "completed"] as TaskStatus[]).map(
                          (target) => (
                            <button
                              key={target}
                              type="button"
                              onClick={() => setFilter(target)}
                              className="rounded-md bg-[var(--bg-card-solid)] px-2 py-1 text-[10px] font-medium text-[var(--accent)] shadow-xs transition hover:bg-[var(--accent-soft)]"
                            >
                              {statusLabels[target]}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                    {false && isAdmin && (
                      <button
                        type="button"
                        onClick={() => openCreateModal(userId, column)}
                        className="ml-auto grid size-6 place-items-center rounded-md bg-[var(--bg-card-solid)] text-[var(--text-muted)]"
                        title={`Add task in ${statusLabels[column]}`}
                      >
                        ＋
                      </button>
                    )}
                  </div>
                  <div
                    className={
                      filter === "all"
                        ? "space-y-3"
                        : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                    }
                  >
                    {columnTasks.length === 0 && filter !== "all" ? (
                      <p className="col-span-full rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                        No tasks in {statusLabels[column]} match the current filter.
                      </p>
                    ) : null}
                    {columnTasks.map((task) => {
                      const earnedPoints = calculateTaskEarnedPoints(
                        task.priority,
                        task.progress,
                      );
                      const maxPoints = PRIORITY_WEIGHTS[task.priority];
                      return (
                        <article
                          key={task.id}
                          className="dashboard-card rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 shadow-[0_2px_8px_rgba(40,48,62,0.02)]"
                        >
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-start gap-2">
                              <span
                                className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-md ${statusIconStyles[task.status]}`}
                                title={statusLabels[task.status]}
                              >
                                <TaskStatusIcon
                                  status={task.status}
                                  className="size-3.5"
                                />
                              </span>
                              <h3 className="min-w-0 break-words text-[11px] font-semibold leading-4 text-[var(--text-heading)]">
                                {task.title}
                              </h3>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {!isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => setDetailsTask(task)}
                                  className="text-[10px] font-medium text-[var(--accent)] hover:underline"
                                  aria-label={`Open details for ${task.title}`}
                                >
                                  Details
                                </button>
                              )}
                              {!isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => void openTaskHistory(task)}
                                  className="text-[10px] font-medium text-[var(--accent)] hover:underline"
                                  aria-label={`View progress history for ${task.title}`}
                                  title="Progress history"
                                >
                                  History
                                </button>
                              )}
                              {false && task.canDelete && (
                                <button
                                  type="button"
                                  onClick={() => deleteTask(task.id)}
                                  className="text-[12px] text-[var(--text-faint)] hover:text-[var(--badge-danger-text)]"
                                  aria-label={`Delete ${task.title}`}
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </div>
                          {task.description && (
                            <p className="mb-3 line-clamp-2 break-words text-[9px] leading-4 text-[var(--text-body)]">
                              {task.description}
                            </p>
                          )}
                          {task.projectName && (
                            <p className="mb-2 text-[9px] font-semibold text-[var(--accent)]">
                              Project: {task.projectName}
                            </p>
                          )}

                          <div className="mb-3 rounded-md border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-2">
                            <div className="mb-1 flex items-center justify-between text-[9px]">
                              <span className="font-semibold text-[var(--text-secondary)]">
                                Progress: {task.progress}%
                              </span>
                              <span className="font-semibold text-[var(--accent)]">
                                +{earnedPoints}/{maxPoints} pts
                              </span>
                            </div>
                            <div className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-track)]">
                              <div
                                className="h-full rounded-full bg-[var(--accent-solid)] transition-all duration-150"
                                style={{ width: `${task.progress}%` }}
                              />
                            </div>
                            {!isAdmin ? <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={task.progress}
                              aria-label={`Progress for ${task.title}`}
                              onChange={(event) =>
                                updateOwnProgress(
                                  task,
                                  Number(event.target.value),
                                )
                              }
                              className="h-3 w-full cursor-pointer accent-[var(--accent-solid)]"
                            /> : <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-track)]"><div className="h-full rounded-full bg-[var(--accent-solid)]" style={{ width: `${task.progress}%` }} /></div>}
                          </div>

                          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[9px] text-[var(--text-faint)]">
                            <span className="flex min-w-0 items-center gap-1 text-[var(--text-secondary)]">
                              <span className="size-5 shrink-0 rounded-full bg-[var(--accent-soft)] text-center text-[8px] font-semibold leading-5 text-[var(--accent-strong)]">
                                {task.assigneeUsername
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </span>
                              <span className="truncate">
                                {isAdmin
                                  ? task.assigneeName || task.assigneeUsername
                                  : `Assigned to ${task.assigneeName || task.assigneeUsername}`}
                                {!isAdmin && (
                                  <span className="ml-1 text-[var(--text-faint)]">
                                    (@{task.assigneeUsername})
                                  </span>
                                )}
                                {task.assignedByUsername
                                  ? ` · assigned by ${task.assignedByUsername}`
                                  : ""}
                              </span>
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[8px] font-semibold ${priorityBadgeStyles[task.priority]}`}
                            >
                              {task.priority[0].toUpperCase() +
                                task.priority.slice(1)}
                            </span>
                          </div>
                          {(task.assignedAt || task.dueDate || task.completedAt || task.assignedByUsername) && (
                            <p className="mb-2 text-[9px] text-[var(--text-faint)]">
                              {task.assignedAt
                                ? `Assigned: ${formatDateDMY(task.assignedAt)}`
                                : ""}
                              {task.assignedAt && task.dueDate ? " · " : ""}
                              {task.dueDate
                                ? `Due: ${formatDateDMY(task.dueDate)}`
                                : ""}
                              {(task.assignedAt || task.dueDate) && task.completedAt
                                ? " · "
                                : ""}
                              {task.completedAt
                                ? `Completed: ${formatDateDMY(task.completedAt)}`
                                : ""}
                              {(task.assignedAt || task.dueDate || task.completedAt) && task.assignedByUsername
                                ? " · "
                                : ""}
                              {task.assignedByUsername
                                ? `Assigned by ${task.assignedByUsername}`
                                : ""}
                            </p>
                          )}
                          {false && isAdmin && task.status === "scheduled" && (
                            <div className="mb-2 grid grid-cols-3 gap-1">
                              {(
                                [
                                  ["in-progress", "In Progress", "bg-[var(--badge-info-bg)] text-[var(--badge-info-text)] hover:opacity-85"],
                                  ["review", "Review", "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)] hover:opacity-85"],
                                  ...(isAdmin
                                    ? [["completed", "Completed", "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)] hover:opacity-85"] as [TaskStatus, string, string]]
                                    : []),
                                ] as [TaskStatus, string, string][]
                              ).map(([nextStatus, btnLabel, btnStyle]) => (
                                <button
                                  key={nextStatus}
                                  type="button"
                                  onClick={() => updateStatus(task, nextStatus)}
                                  className={`min-w-0 truncate rounded px-1.5 py-1 text-[9px] font-semibold transition ${btnStyle}`}
                                >
                                  {btnLabel}
                                </button>
                              ))}
                            </div>
                          )}
                          {!isAdmin && <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            onChange={(event) =>
                              updateStatus(
                                task,
                                event.target.value as TaskStatus,
                              )
                            }
                            className="h-7 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 text-[9px] text-[var(--text-secondary)]"
                          >
                            {statusOptions.map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>}
                          {task.latestComment && <p className="mt-2 rounded-md border border-[var(--border-divider)] bg-[var(--bg-subtle)] px-2 py-1.5 text-[9px] text-[var(--text-body)]">Latest update: {task.latestComment}</p>}
                          {!isAdmin && <TaskCommentBox
                            onSubmit={(comment) =>
                              void persistTaskUpdate(task.id, {
                                progress: task.progress,
                                comment,
                              })
                            }
                          />}
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>}
        </div>
      </div>

      {detailsTask && !isAdmin && (
        <UserTaskDetails
          taskId={detailsTask.id}
          taskTitle={detailsTask.title}
          onClose={() => setDetailsTask(null)}
        />
      )}
      {historyTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0622]/55 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Task progress history">
          <section className="dashboard-dialog max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-solid)] p-6 text-[var(--text-primary)] shadow-2xl">
            <div className="flex items-start justify-between gap-4"><div><h2 className="text-base font-bold text-[var(--text-heading)]">{historyTask.title}</h2><p className="mt-1 text-xs text-[var(--text-body)]">{historyTask.progress}% complete</p></div><button type="button" onClick={()=>setHistoryTask(null)} className="rounded-md px-2 text-xl text-[var(--text-muted)] hover:bg-[var(--bg-hover)]" aria-label="Close progress history">×</button></div>
            <h3 className="mb-3 mt-5 text-xs font-bold text-[var(--text-heading)]">Progress history</h3>
            {taskHistory.length===0?<p className="rounded-lg bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-muted)]">No progress updates yet.</p>:<ol className="space-y-3">{taskHistory.map((entry)=><li key={entry.id} className="border-l-2 border-[var(--accent-border)] pl-3"><div className="flex justify-between gap-3 text-[10px] text-[var(--text-muted)]"><span className="font-semibold text-[var(--accent)]">{entry.username || username}</span><span>{new Date(entry.updatedAt).toLocaleString()}</span></div><p className="mt-1 text-xs font-semibold text-[var(--text-heading)]">{entry.progress}% · {statusLabels[entry.status as TaskStatus] ?? entry.status}</p>{entry.comment&&<p className="mt-1 text-xs text-[var(--text-body)]">{entry.comment}</p>}</li>)}</ol>}
          </section>
        </div>
      )}
      {false && createOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d2430]/25 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold">Create task</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="size-8 rounded-full text-[#8e949e] hover:bg-[#f6f7fb]"
              >
                ×
              </button>
            </div>
            <form
              onSubmit={async (event) => {
                const created = await addTask(event);
                if (created) setCreateOpen(false);
              }}
              className="space-y-4"
            >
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
                  rows={3}
                  className="mt-2 w-full rounded-lg border border-[#e7eaf0] px-3 py-3 text-sm font-normal outline-none focus:border-[#4e86e8]"
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold">
                  Assign to
                  <select
                    value={assigneeId}
                    onChange={(event) => setAssigneeId(event.target.value)}
                    className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
                  >
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.username}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold">
                  Due date
                  <input
                    type="date"
                    value={dueDate}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(event) => setDueDate(event.target.value)}
                    required
                    className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Priority (Score weight)
                  <select
                    value={priority}
                    onChange={(event) =>
                      setPriority(event.target.value as TaskPriority)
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
                      const nextStatus = event.target.value as TaskStatus;
                      setStatus(nextStatus);
                      setProgress(
                        deriveProgressFromStatus(nextStatus, progress),
                      );
                    }}
                    className="mt-2 h-11 w-full rounded-lg border border-[#e7eaf0] px-3 text-sm font-normal"
                  >
                    {Object.entries(statusLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-xs font-semibold">
                <span className="flex items-center justify-between">
                  <span>Initial progress</span>
                  <span className="text-[#4e86e8]">{progress}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={progress}
                  onChange={(event) => {
                    const nextProgress = Number(event.target.value);
                    setProgress(nextProgress);
                    setStatus(deriveStatusFromProgress(nextProgress, status));
                  }}
                  className="mt-2 w-full cursor-pointer accent-[#4e86e8]"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-10 rounded-lg border border-[#e7eaf0] px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 rounded-lg bg-[#4e86e8] px-4 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {isSubmitting ? "Creating..." : "Create task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function TaskCommentBox({ onSubmit }: { onSubmit: (comment: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="mt-2 flex gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        const comment = value.trim();
        if (!comment) return;
        onSubmit(comment);
        setValue("");
      }}
    >
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Add an update..."
        maxLength={500}
        className="h-7 min-w-0 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 text-[9px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-faint)] focus:border-[var(--accent)]"
      />
      <button
        type="submit"
        className="h-7 shrink-0 rounded-md bg-[var(--accent-soft)] px-2.5 text-[9px] font-semibold text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft-hover)]"
      >
        Post
      </button>
    </form>
  );
}
