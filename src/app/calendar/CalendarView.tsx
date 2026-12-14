"use client";

import { useMemo, useState } from "react";
import { formatDateDMY } from "@/lib/task-scoring";

type CalendarTask = {
  id: string;
  title: string;
  description: string;
  status: "pending" | "scheduled" | "in-progress" | "review" | "completed";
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

type AccountOption = {
  id: string;
  username: string;
};

type DateState = "submitted-before" | "submitted-after" | "overdue" | "upcoming" | "today";
type CalendarDateMode = "due" | "assigned" | "completed";

function getDateState(task: CalendarTask): DateState {
  if (!task.dueDate) return "upcoming";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(task.dueDate + "T00:00:00");

  if (task.status === "completed") {
    const submittedOn = task.completedDate || task.workDate;
    if (submittedOn) {
      const submitted = new Date(submittedOn + "T00:00:00");
      return submitted <= due ? "submitted-before" : "submitted-after";
    }
    return due >= today ? "submitted-before" : "submitted-after";
  }
  if (due.getTime() === today.getTime()) return "today";
  if (due < today) return "overdue";
  return "upcoming";
}

const dateStateConfig: Record<DateState, { label: string; bg: string; text: string; border: string; dot: string }> = {
  "submitted-before": {
    label: "✓ Submitted Before Due Date",
    bg: "bg-[var(--badge-success-bg)]",
    text: "text-[var(--badge-success-text)]",
    border: "border-[var(--border-subtle)]",
    dot: "bg-[#22bba8]",
  },
  "submitted-after": {
    label: "✓ Submitted After Due Date",
    bg: "bg-[var(--badge-warn-bg)]",
    text: "text-[var(--badge-warn-text)]",
    border: "border-[var(--border-subtle)]",
    dot: "bg-[#f3aa43]",
  },
  overdue: {
    label: "⚠ Overdue",
    bg: "bg-[var(--badge-danger-bg)]",
    text: "text-[var(--badge-danger-text)]",
    border: "border-[var(--border-subtle)]",
    dot: "bg-[#e1556c]",
  },
  today: {
    label: "📌 Due Today",
    bg: "bg-[var(--accent-soft)]",
    text: "text-[var(--accent-strong)]",
    border: "border-[var(--accent-border)]",
    dot: "bg-[var(--accent-solid)]",
  },
  upcoming: {
    label: "🗓 Upcoming",
    bg: "bg-[var(--bg-subtle)]",
    text: "text-[var(--text-secondary)]",
    border: "border-[var(--border-subtle)]",
    dot: "bg-[#9ca3af]",
  },
};

const priorityColors: Record<string, string> = {
  high: "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]",
  medium: "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]",
  low: "bg-[var(--badge-success-bg)] text-[var(--badge-success-text)]",
};

const statusLabels: Record<CalendarTask["status"], string> = {
  pending: "Pending",
  scheduled: "Pending",
  "in-progress": "In Progress",
  review: "In Progress",
  completed: "Completed",
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfWeek(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

export default function CalendarView({
  tasks,
  accounts = [],
  isAdmin,
}: {
  tasks: CalendarTask[];
  accounts?: AccountOption[];
  isAdmin: boolean;
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(today.getDate());
  const [filterState, setFilterState] = useState<DateState | "all">("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [dateMode, setDateMode] = useState<CalendarDateMode>("due");
  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const assigneeFilteredTasks = useMemo(() => {
    if (!isAdmin || assigneeFilter === "all") return tasks;
    return tasks.filter((t) => t.assigneeId === assigneeFilter);
  }, [tasks, assigneeFilter, isAdmin]);

  const projectOptions = useMemo(
    () => [...new Set(tasks.map((task) => task.projectName).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [tasks],
  );
  const calendarTasks = useMemo(() => {
    if (isAdmin) return assigneeFilteredTasks;
    return assigneeFilteredTasks.filter((task) =>
      (projectFilter === "all" || task.projectName === projectFilter) &&
      (statusFilter === "all" || task.status === statusFilter),
    );
  }, [assigneeFilteredTasks, isAdmin, projectFilter, statusFilter]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, CalendarTask[]>();
    for (const task of calendarTasks) {
      const key =
        dateMode === "assigned"
          ? task.assignedDate
          : dateMode === "completed"
            ? task.completedDate
            : task.dueDate;
      if (!key) continue;
      const existing = map.get(key) ?? [];
      map.set(key, [...existing, task]);
    }
    return map;
  }, [calendarTasks, dateMode]);

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfWeek(viewYear, viewMonth);

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const selectedDateStr = selectedDay != null
    ? `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`
    : null;

  const selectedTasks = selectedDateStr ? (tasksByDate.get(selectedDateStr) ?? []) : [];

  const filteredListTasks = useMemo(() => {
    if (filterState === "all") return calendarTasks;
    return calendarTasks.filter((t) => getDateState(t) === filterState);
  }, [calendarTasks, filterState]);

  function prevMonth() {
    if (viewMonth === 0) { setViewYear((y) => y - 1); setViewMonth(11); }
    else setViewMonth((m) => m - 1);
    setSelectedDay(null);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear((y) => y + 1); setViewMonth(0); }
    else setViewMonth((m) => m + 1);
    setSelectedDay(null);
  }

  const stateCounts = useMemo(() => {
    const counts: Record<DateState | "all", number> = {
      all: calendarTasks.length,
      "submitted-before": 0,
      "submitted-after": 0,
      overdue: 0,
      today: 0,
      upcoming: 0,
    };
    for (const t of calendarTasks) counts[getDateState(t)]++;
    return counts;
  }, [calendarTasks]);

  return (
    <div className="dashboard-content p-4 sm:p-6 lg:p-7">
      {/* Controls & Date Mode */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1">
          <button
            type="button"
            onClick={() => setDateMode("due")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              dateMode === "due"
                ? "bg-[var(--accent-solid)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            By Due Date
          </button>
          <button
            type="button"
            onClick={() => setDateMode("assigned")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              dateMode === "assigned"
                ? "bg-[var(--accent-solid)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            By Assigned Date
          </button>
          <button
            type="button"
            onClick={() => setDateMode("completed")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              dateMode === "completed"
                ? "bg-[var(--accent-solid)] text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            By Completed Date
          </button>
        </div>

        {isAdmin && (
          <select
            aria-label="Filter calendar by user"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-3 text-xs text-[var(--text-secondary)]"
          >
            <option value="all">All Assigned Users</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.username}
              </option>
            ))}
          </select>
        )}
      </div>

      {!isAdmin && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3">
          <label className="flex items-center gap-2 text-[10px] font-semibold text-[var(--text-body)]">
            Project
            <select value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)} className="h-8 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-2 text-[11px] font-normal text-[var(--text-secondary)]">
              <option value="all">All projects</option>
              <option value="">No project</option>
              {projectOptions.map((project) => <option key={project} value={project}>{project}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[10px] font-semibold text-[var(--text-body)]">
            Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-8 rounded-lg border border-[var(--border-input)] bg-[var(--bg-input)] px-2 text-[11px] font-normal text-[var(--text-secondary)]">
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="scheduled">Scheduled</option>
              <option value="in-progress">In Progress</option>
              <option value="review">Review</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <span className="ml-auto text-[10px] text-[var(--text-muted)]">Task counts on calendar days show your daily workload.</span>
        </div>
      )}

      {/* Legend / Filter Bar */}
      <div className="mb-5 flex flex-wrap gap-2">
        {([
          ["all", "All", "bg-[var(--badge-neutral-bg)]", "text-[var(--badge-neutral-text)]"],
          ["submitted-before", "Submitted Before Due", "bg-[var(--badge-success-bg)]", "text-[var(--badge-success-text)]"],
          ["submitted-after", "Submitted After Due", "bg-[var(--badge-warn-bg)]", "text-[var(--badge-warn-text)]"],
          ["overdue", "Overdue", "bg-[var(--badge-danger-bg)]", "text-[var(--badge-danger-text)]"],
          ["today", "Due Today", "bg-[var(--accent-soft)]", "text-[var(--accent-strong)]"],
          ["upcoming", "Upcoming", "bg-[var(--bg-subtle)]", "text-[var(--text-secondary)]"],
        ] as [DateState | "all", string, string, string][]).map(([state, label, bg, text]) => (
          <button
            key={state}
            type="button"
            onClick={() => setFilterState(state)}
            className={`flex items-center gap-1.5 rounded-full border border-[var(--border-divider)] px-3 py-1.5 text-xs font-semibold transition ${bg} ${text} ${filterState === state ? "ring-2 ring-offset-1 ring-current" : "opacity-85 hover:opacity-100"}`}
          >
            {label}
            <span className="rounded-full bg-[var(--bg-card-solid)]/60 px-1.5 py-0.5 text-[10px]">
              {stateCounts[state]}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        {/* Calendar Grid */}
        <div className="dashboard-card rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              className="grid size-8 place-items-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            >
              ‹
            </button>
            <h2 className="text-sm font-bold text-[var(--text-heading)]">
              {MONTHS[viewMonth]} {viewYear}
            </h2>
            <button
              type="button"
              onClick={nextMonth}
              className="grid size-8 place-items-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            >
              ›
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold text-[var(--text-faint)]">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span key={d} className="py-1">{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-1">
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayTasks = tasksByDate.get(dateStr) ?? [];
              const isToday = dateStr === todayStr;
              const isSelected = day === selectedDay;
              const hasOverdue = dayTasks.some((t) => getDateState(t) === "overdue");
              const hasCompleted = dayTasks.some((t) => t.status === "completed");
              const hasUpcoming = dayTasks.some((t) => getDateState(t) === "upcoming" || getDateState(t) === "today");

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`relative mx-auto flex h-9 w-9 flex-col items-center justify-center rounded-lg text-xs transition
                    ${isSelected ? "bg-[var(--accent-solid)] text-white font-bold" : isToday ? "border-2 border-[var(--accent)] font-bold text-[var(--accent-strong)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"}
                  `}
                >
                  {day}
                  {dayTasks.length > 0 && (
                    <span className="mt-0.5 flex gap-0.5">
                      {!isAdmin ? (
                        <span className={`text-[8px] font-bold leading-none ${isSelected ? "text-white/90" : "text-[var(--accent)]"}`}>
                          {dayTasks.length}
                        </span>
                      ) : (
                        <>
                          {hasOverdue && <i className="size-1 rounded-full bg-[#e1556c]" />}
                          {hasCompleted && <i className="size-1 rounded-full bg-[#22bba8]" />}
                          {hasUpcoming && <i className="size-1 rounded-full bg-[var(--accent)]" />}
                        </>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3 border-t border-[var(--border-divider)] pt-3 text-[10px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#22bba8]" />Completed</span>
            <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#e1556c]" />Overdue</span>
            <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[var(--accent-solid)]" />Upcoming</span>
          </div>

          {selectedDateStr && (
            <div className="mt-4 border-t border-[var(--border-divider)] pt-4">
              <p className="mb-2 text-[11px] font-semibold text-[var(--text-body)]">
                {selectedTasks.length > 0
                  ? `${selectedTasks.length} task${selectedTasks.length === 1 ? "" : "s"} (${dateMode} on ${formatDateDMY(selectedDateStr)})`
                  : `No tasks (${dateMode} on ${formatDateDMY(selectedDateStr)})`}
              </p>
              <div className="space-y-2">
                {selectedTasks.map((task) => {
                  const state = getDateState(task);
                  const cfg = dateStateConfig[state];
                  return (
                    <div
                      key={task.id}
                      className={`rounded-lg border p-2.5 ${cfg.bg} ${cfg.border}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-[11px] font-semibold ${cfg.text}`}>{task.title}</p>
                        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${priorityColors[task.priority]}`}>
                          {task.priority}
                        </span>
                      </div>
                      <p className={`mt-1 text-[10px] ${cfg.text} opacity-85`}>
                        {task.assigneeUsername} · {statusLabels[task.status]} ({task.progress}%)
                      </p>
                      {task.projectName && (
                        <p className={`mt-1 text-[10px] ${cfg.text} opacity-85`}>
                          Project: {task.projectName}
                        </p>
                      )}
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--bg-track)]">
                        <div className={`h-full rounded-full ${cfg.dot} transition-all`} style={{ width: `${task.progress}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Task List Panel */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-heading)]">
              {filterState === "all" ? "Tasks — Assigned, Due & Completed Dates" : dateStateConfig[filterState as DateState]?.label}
            </h2>
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-strong)]">
              {filteredListTasks.length} tasks
            </span>
          </div>

          {filteredListTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-12 text-center text-sm text-[var(--text-muted)]">
              No tasks match this filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredListTasks.map((task) => {
                const state = getDateState(task);
                const cfg = dateStateConfig[state];
                return (
                  <div
                    key={task.id}
                    className={`dashboard-card rounded-xl border p-4 ${cfg.bg} ${cfg.border}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold ${cfg.text}`}>{task.title}</p>
                        {task.projectName && (
                          <p className="mt-0.5 text-[10px] font-medium text-[var(--text-body)]">
                            Project: {task.projectName}
                          </p>
                        )}
                        {task.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-muted)]">{task.description}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityColors[task.priority]}`}>
                          {task.priority}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
                          {cfg.label}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3 text-[10px] sm:grid-cols-3">
                      <div>
                        <p className="text-[var(--text-muted)]">Completed Date</p>
                        <p className="font-semibold text-[var(--text-secondary)]">
                          {task.completedDate ? formatDateDMY(task.completedDate) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)]">Assigned Date</p>
                        <p className="font-semibold text-[var(--text-secondary)]">
                          {task.assignedDate ? formatDateDMY(task.assignedDate) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)]">Due Date</p>
                        <p className={`font-semibold ${cfg.text}`}>
                          {task.dueDate ? formatDateDMY(task.dueDate) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)]">Assignee</p>
                        <p className="font-semibold text-[var(--text-secondary)]">
                          {task.assigneeUsername}
                          {task.assignedByUsername ? ` (by ${task.assignedByUsername})` : ""}
                        </p>
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)]">User Work</p>
                        <p className="font-semibold text-[var(--text-secondary)]">
                          {statusLabels[task.status]} · {task.progress}%
                          {task.workDate ? ` (${formatDateDMY(task.workDate)})` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-track)]">
                      <div
                        className={`h-full rounded-full transition-all ${cfg.dot}`}
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
