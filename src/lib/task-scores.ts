import "server-only";

import { ObjectId } from "mongodb";
import clientPromise from "@/lib/mongodb";
import { getUsersCollection } from "@/lib/users";
import {
  computeUserScoreSummary,
  isTaskPriority,
  isTaskStatus,
  resolveTaskProgress,
  type TaskPriority,
  type TaskStatus,
  type UserScoreSummary,
} from "@/lib/task-scoring";

type RawTaskForScore = {
  userId?: unknown;
  assigneeId?: unknown;
  priority?: unknown;
  status?: unknown;
  progress?: unknown;
  completed?: unknown;
};

function normalizeTaskForScore(task: RawTaskForScore): {
  assigneeId: string;
  priority: TaskPriority;
  status: TaskStatus;
  progress: number;
} | null {
  const assigneeId =
    typeof task.assigneeId === "string" && task.assigneeId
      ? task.assigneeId
      : typeof task.userId === "string"
        ? task.userId
        : "";
  if (!assigneeId) return null;

  const priority: TaskPriority = isTaskPriority(task.priority)
    ? task.priority
    : "low";
  const completed = Boolean(task.completed);
  const status: TaskStatus = isTaskStatus(task.status)
    ? task.status
    : completed
      ? "completed"
      : "scheduled";
  const progress = resolveTaskProgress(task.progress, status, completed);

  return { assigneeId, priority, status, progress };
}

export async function syncUserScores(
  targetUserIds?: string[],
): Promise<UserScoreSummary[]> {
  const [client, usersCollection] = await Promise.all([
    clientPromise,
    getUsersCollection(),
  ]);

  const targetSet = targetUserIds?.length ? new Set(targetUserIds) : null;

  const [allUsers, rawTasks] = await Promise.all([
    usersCollection
      .find({}, { projection: { _id: 1, username: 1 } })
      .sort({ createdAt: -1 })
      .toArray(),
    client
      .db()
      .collection<RawTaskForScore>("tasks")
      .find(
        targetSet
          ? {
              $or: [
                { assigneeId: { $in: [...targetSet] } },
                { assigneeId: { $exists: false }, userId: { $in: [...targetSet] } },
              ],
            }
          : {},
        {
          projection: {
            userId: 1,
            assigneeId: 1,
            priority: 1,
            status: 1,
            progress: 1,
            completed: 1,
          },
        },
      )
      .toArray(),
  ]);

  const tasksByUser = new Map<
    string,
    Array<{ priority: TaskPriority; progress: number; status: TaskStatus }>
  >();

  for (const rawTask of rawTasks) {
    const normalized = normalizeTaskForScore(rawTask);
    if (!normalized) continue;
    const list = tasksByUser.get(normalized.assigneeId) ?? [];
    list.push({
      priority: normalized.priority,
      progress: normalized.progress,
      status: normalized.status,
    });
    tasksByUser.set(normalized.assigneeId, list);
  }

  const summaries: UserScoreSummary[] = [];
  const bulkOps: Array<{
    updateOne: {
      filter: { _id: ObjectId };
      update: {
        $set: {
          score: number;
          maxScore: number;
          efficiency: number;
          avgProgress: number;
          totalTasks: number;
          completedTasks: number;
          scoreUpdatedAt: Date;
        };
      };
    };
  }> = [];

  const now = new Date();
  for (const user of allUsers) {
    const id = user._id.toString();
    if (targetSet && !targetSet.has(id)) continue;

    const summary = computeUserScoreSummary(
      { id, username: user.username },
      tasksByUser.get(id) ?? [],
    );
    summaries.push(summary);
    bulkOps.push({
      updateOne: {
        filter: { _id: user._id },
        update: {
          $set: {
            score: summary.score,
            maxScore: summary.maxScore,
            efficiency: summary.efficiency,
            avgProgress: summary.avgProgress,
            totalTasks: summary.totalTasks,
            completedTasks: summary.completedTasks,
            scoreUpdatedAt: now,
          },
        },
      },
    });
  }

  if (bulkOps.length > 0) {
    await usersCollection.bulkWrite(bulkOps);
  }

  return summaries.sort(
    (a, b) =>
      b.score - a.score ||
      b.avgProgress - a.avgProgress ||
      a.username.localeCompare(b.username),
  );
}
