export type TaskPriority = "high" | "medium" | "low";
export type TaskStatus = "pending" | "scheduled" | "in-progress" | "review" | "completed";

export type UserScoreSummary = {
  id: string;
  username: string;
  score: number;
  maxScore: number;
  efficiency: number;
  avgProgress: number;
  totalTasks: number;
  completedTasks: number;
};

export const PRIORITY_WEIGHTS: Record<TaskPriority, number> = {
  high: 100,
  medium: 60,
  low: 30,
};

export const DEFAULT_STATUS_PROGRESS: Record<TaskStatus, number> = {
  pending: 0,
  scheduled: 0,
  "in-progress": 45,
  review: 75,
  completed: 100,
};

export function isTaskStatus(value: unknown): value is TaskStatus {
  return (
    value === "pending" ||
    value === "scheduled" ||
    value === "in-progress" ||
    value === "review" ||
    value === "completed"
  );
}

export function isTaskWorkflowStatus(value: unknown): value is "pending" | "in-progress" | "completed" {
  return value === "pending" || value === "in-progress" || value === "completed";
}

export function normalizeTaskStatus(value: unknown, progress?: unknown): TaskStatus {
  if (value === "scheduled") return "pending";
  if (value === "review") return typeof progress === "number" && progress >= 100 ? "completed" : "in-progress";
  return isTaskStatus(value) ? value : "pending";
}

export function isTaskPriority(value: unknown): value is TaskPriority {
  return value === "high" || value === "medium" || value === "low";
}

export function clampProgress(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(Math.min(100, Math.max(0, value)));
}

export function resolveTaskProgress(
  rawProgress: unknown,
  status: TaskStatus,
  completed?: boolean,
): number {
  const parsed = clampProgress(rawProgress);
  if (parsed !== null) {
    return status === "completed" || completed ? 100 : parsed;
  }
  if (completed) return 100;
  return DEFAULT_STATUS_PROGRESS[status];
}

export function deriveStatusFromProgress(
  progress: number,
  currentStatus: TaskStatus,
): TaskStatus {
  void currentStatus;
  if (progress >= 100) return "completed";
  if (progress <= 0) return "pending";
  return "in-progress";
}

export function deriveProgressFromStatus(
  nextStatus: TaskStatus,
  currentProgress: number,
): number {
  if (nextStatus === "completed") return 100;
  if (nextStatus === "pending") return 0;
  if (nextStatus === "scheduled") return 0;
  if (nextStatus === "review") {
    return currentProgress >= 70 ? currentProgress : DEFAULT_STATUS_PROGRESS.review;
  }
  return currentProgress > 0 && currentProgress < 100
    ? currentProgress
    : DEFAULT_STATUS_PROGRESS["in-progress"];
}

export function formatDateDMY(isoDate: string): string {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.slice(0, 10).split("-");
  if (!year || !month || !day) return isoDate;
  return `${day}-${month}-${year}`;
}

export function calculateTaskEarnedPoints(
  priority: TaskPriority,
  progress: number,
): number {
  const clamped = clampProgress(progress) ?? 0;
  return Math.round((PRIORITY_WEIGHTS[priority] * clamped) / 100);
}

export function computeUserScoreSummary(
  user: { id: string; username: string },
  tasks: Array<{ priority: TaskPriority; progress: number; status: TaskStatus }>,
): UserScoreSummary {
  const totalTasks = tasks.length;
  if (totalTasks === 0) {
    return {
      id: user.id,
      username: user.username,
      score: 0,
      maxScore: 0,
      efficiency: 0,
      avgProgress: 0,
      totalTasks: 0,
      completedTasks: 0,
    };
  }

  let score = 0;
  let maxScore = 0;
  let progressSum = 0;
  let completedTasks = 0;

  for (const task of tasks) {
    const progress = resolveTaskProgress(task.progress, task.status);
    const weight = PRIORITY_WEIGHTS[task.priority];
    maxScore += weight;
    score += Math.round((weight * progress) / 100);
    progressSum += progress;
    if (task.status === "completed" || progress >= 100) {
      completedTasks += 1;
    }
  }

  return {
    id: user.id,
    username: user.username,
    score,
    maxScore,
    efficiency: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
    avgProgress: Math.round(progressSum / totalTasks),
    totalTasks,
    completedTasks,
  };
}
