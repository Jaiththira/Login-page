import { ObjectId } from "mongodb";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { syncUserScores } from "@/lib/task-scores";
import {
  deriveProgressFromStatus,
  deriveStatusFromProgress,
  isTaskPriority,
  isTaskWorkflowStatus,
  normalizeTaskStatus,
  resolveTaskProgress,
  type TaskStatus,
} from "@/lib/task-scoring";

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidDateString(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return jsonResponse({ error: "Invalid task" }, 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }
  if (!isRecord(body)) {
    return jsonResponse({ error: "Invalid update payload" }, 400);
  }

  const hasStatus = "status" in body && body.status !== undefined;
  const hasProgress = "progress" in body && body.progress !== undefined;
  const comment =
    typeof body.comment === "string" ? body.comment.trim().slice(0, 500) : "";

  const isAdmin = isAdminUser(user);
  const hasAdminFields =
    isAdmin &&
    (["title", "description", "projectName", "startDate", "dueDate", "priority", "assigneeId"] as const).some(
      (key) => key in body && body[key] !== undefined,
    );

  if (!hasStatus && !hasProgress && !comment && !hasAdminFields) {
    return jsonResponse(
      { error: "Provide status, progress, or updated fields" },
      400,
    );
  }

  if (hasStatus && !isTaskWorkflowStatus(body.status)) {
    return jsonResponse({ error: "Choose a valid status" }, 400);
  }


  if (
    hasProgress &&
    (typeof body.progress !== "number" ||
      !Number.isFinite(body.progress) ||
      body.progress < 0 ||
      body.progress > 100)
  ) {
    return jsonResponse(
      { error: "Progress must be a number between 0 and 100" },
      400,
    );
  }

  if (isAdmin && "priority" in body && body.priority !== undefined && !isTaskPriority(body.priority)) {
    return jsonResponse({ error: "Choose a valid priority" }, 400);
  }

  if (
    isAdmin &&
    "startDate" in body && body.startDate !== undefined &&
    (typeof body.startDate !== "string" || (body.startDate !== "" && !isValidDateString(body.startDate)))
  ) {
    return jsonResponse({ error: "Choose a valid start date" }, 400);
  }
  if (
    isAdmin &&
    "dueDate" in body &&
    body.dueDate !== undefined &&
    (typeof body.dueDate !== "string" ||
      (body.dueDate !== "" && !isValidDateString(body.dueDate)))
  ) {
    return jsonResponse({ error: "Choose a valid due date" }, 400);
  }

  const client = await clientPromise;
  const db = client.db();
  const tasksCollection = db.collection("tasks");
  const filter = isAdmin
    ? { _id: new ObjectId(id) }
    : {
        _id: new ObjectId(id),
        assigneeId: user.id,
      };

  const existing = await tasksCollection.findOne(filter);
  if (!existing) return jsonResponse({ error: "Task not found" }, 404);

  const currentStatus: TaskStatus = existing.completed
    ? "completed"
    : normalizeTaskStatus(existing.status, existing.progress);
  const currentProgress = resolveTaskProgress(
    existing.progress,
    currentStatus,
    Boolean(existing.completed),
  );

  if (isAdmin && "priority" in body && body.priority !== undefined && !isTaskPriority(body.priority)) {
    return jsonResponse({ error: "Choose a valid priority" }, 400);
  }
  if (isAdmin && "assigneeId" in body && (typeof body.assigneeId !== "string" || !ObjectId.isValid(body.assigneeId))) {
    return jsonResponse({ error: "Choose a valid assignee" }, 400);
  }

  // Admin-only field updates
  const adminUpdates: Record<string, unknown> = {};
  if (isAdmin) {
    if (typeof body.title === "string") {
      const nextTitle = body.title.trim();
      if (!nextTitle || nextTitle.length > 200) {
        return jsonResponse(
          { error: "Task title must be between 1 and 200 characters" },
          400,
        );
      }
      adminUpdates.title = nextTitle;
    }
    if (typeof body.description === "string") {
      if (body.description.trim().length > 2000) {
        return jsonResponse(
          { error: "Description must be at most 2000 characters" },
          400,
        );
      }
      adminUpdates.description = body.description.trim();
    }
    if ("projectName" in body) {
      if (typeof body.projectName !== "string" || body.projectName.trim().length > 120) {
        return jsonResponse({ error: "Project name must be at most 120 characters" }, 400);
      }
      adminUpdates.projectName = body.projectName.trim();
    }
    if (typeof body.startDate === "string") {
      if (body.startDate && (!isValidDateString(body.startDate) || body.startDate > String(body.dueDate ?? existing.dueDate ?? "9999-12-31"))) return jsonResponse({ error: "Start date must be on or before the due date" }, 400);
      adminUpdates.startDate = body.startDate;
    }
    if (typeof body.dueDate === "string") {
      if (body.dueDate && (!isValidDateString(body.dueDate) || body.dueDate < new Date().toISOString().slice(0, 10))) return jsonResponse({ error: "Choose a valid due date that is not in the past" }, 400);
      adminUpdates.dueDate = body.dueDate;
    }
    if (isTaskPriority(body.priority)) {
      adminUpdates.priority = body.priority;
      adminUpdates.scoreWeight = ({ high: 100, medium: 60, low: 30 } as const)[body.priority];
    }
    if (typeof body.assigneeId === "string" && ObjectId.isValid(body.assigneeId)) {
      const assignee = await db
        .collection("users")
        .findOne(
          { _id: new ObjectId(body.assigneeId), username: { $ne: "admin" } },
          { projection: { username: 1, name: 1, email: 1 } },
        );
      if (!assignee) {
        return jsonResponse({ error: "Assignee account not found" }, 400);
      }
      adminUpdates.assigneeId = body.assigneeId;
      adminUpdates.assignedTo = new ObjectId(body.assigneeId);
      adminUpdates.assigneeUsername = assignee.username;
      adminUpdates.assigneeName = typeof assignee.name === "string" ? assignee.name : assignee.username;
      adminUpdates.assigneeEmail = typeof assignee.email === "string" ? assignee.email : "";
    }
  }

  let nextStatus: TaskStatus = currentStatus;
  let nextProgress = currentProgress;

  if (hasStatus && hasProgress) {
    const requestedStatus = body.status as TaskStatus;
    const requestedProgress = Math.round(body.progress as number);
    nextStatus = requestedProgress === 100 || requestedStatus === "completed"
      ? "completed"
      : requestedStatus === "scheduled" ? "pending" : requestedStatus;
    nextProgress = nextStatus === "completed" ? 100 : requestedProgress;
  } else if (hasProgress) {
    nextProgress = Math.round(body.progress as number);
    nextStatus = currentStatus === "completed" && !isAdmin
      ? "completed"
      : deriveStatusFromProgress(nextProgress, currentStatus);
  } else if (hasStatus) {
    nextStatus = body.status as TaskStatus;
    nextProgress = deriveProgressFromStatus(nextStatus, currentProgress);
  }

  if (nextStatus === "completed") nextProgress = 100;

  const statusChanged = nextStatus !== currentStatus;
  const progressChanged = nextProgress !== currentProgress;

  const now = new Date();
  await tasksCollection.updateOne(filter, {
    $set: {
      ...adminUpdates,
      status: nextStatus,
      progress: nextProgress,
      latestComment: comment,
      completed: nextStatus === "completed",
      completedAt: nextStatus === "completed" ? (existing.completedAt ?? now) : null,
      updatedAt: now,
    },
  });

  if (statusChanged || progressChanged || comment) {
    const updateRecord = {
      taskId: new ObjectId(id),
      userId: user.id,
      username: user.username,
      previousStatus: currentStatus,
      newStatus: nextStatus,
      previousProgress: currentProgress,
      newProgress: nextProgress,
      comment: comment || null,
      updatedAt: now,
    };
    await Promise.all([
      db.collection("taskProgressHistory").insertOne(updateRecord),
      db.collection("taskProgress").insertOne({
        taskId: new ObjectId(id),
        userId: user.id,
        progressPercentage: nextProgress,
        status: nextStatus,
        comments: comment,
        updatedAt: now,
      }),
    ]);
  }

  const userScores = await syncUserScores();

  return jsonResponse({
    success: true,
    task: {
      id,
      ...adminUpdates,
      status: nextStatus,
      progress: nextProgress,
      ...(typeof adminUpdates.assigneeId === "string"
        ? {
            assigneeId: adminUpdates.assigneeId,
            assigneeUsername: adminUpdates.assigneeUsername,
          }
        : {}),
    },
    userScores,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return jsonResponse({ error: "Invalid task" }, 400);

  const client = await clientPromise;
  if (!isAdminUser(user)) return jsonResponse({ error: "Only admin can delete tasks" }, 403);
  const result = await client.db().collection("tasks").deleteOne({ _id: new ObjectId(id) });

  if (!result.deletedCount) return jsonResponse({ error: "Task not found" }, 404);

  await Promise.all([
    client.db().collection("taskProgressHistory").deleteMany({ taskId: new ObjectId(id) }),
    client.db().collection("taskProgress").deleteMany({ taskId: new ObjectId(id) }),
  ]);

  const userScores = await syncUserScores();
  return jsonResponse({ success: true, userScores });
}
