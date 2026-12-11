import { ObjectId } from "mongodb";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

type ChecklistItem = { id: string; title: string; done: boolean };
type PrivateComment = { id: string; text: string; createdAt: Date };
type UserTaskDetailsDocument = {
  taskId: ObjectId;
  userId: string;
  checklist: ChecklistItem[];
  note: string;
  comments: PrivateComment[];
  updatedAt: Date;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeDetails(record: Record<string, unknown> | null) {
  const checklist = Array.isArray(record?.checklist)
    ? record.checklist.filter(isRecord).map((item) => ({
        id: String(item.id ?? ""),
        title: String(item.title ?? ""),
        done: item.done === true,
      }))
    : [];
  const comments = Array.isArray(record?.comments)
    ? record.comments.filter(isRecord).map((comment) => ({
        id: String(comment.id ?? ""),
        text: String(comment.text ?? ""),
        createdAt: comment.createdAt instanceof Date ? comment.createdAt : new Date(String(comment.createdAt ?? "")),
      }))
    : [];

  return {
    checklist,
    note: typeof record?.note === "string" ? record.note : "",
    comments,
  };
}

async function findOwnedTask(taskId: ObjectId, userId: string) {
  const db = (await clientPromise).db();
  return db.collection("tasks").findOne(
    { _id: taskId, assigneeId: userId },
    { projection: { _id: 1 } },
  );
}

async function getDetails(taskId: ObjectId, userId: string) {
  const db = (await clientPromise).db();
  const details = await db.collection("userTaskDetails").findOne({
    taskId,
    userId,
  });
  return normalizeDetails(details);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdminUser(user)) {
    return Response.json({ error: "User-only resource" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return Response.json({ error: "Invalid task" }, { status: 400 });
  }
  const taskId = new ObjectId(id);
  if (!(await findOwnedTask(taskId, user.id))) {
    return Response.json({ error: "Task not found" }, { status: 404 });
  }

  return Response.json(await getDetails(taskId, user.id));
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdminUser(user)) {
    return Response.json({ error: "User-only resource" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return Response.json({ error: "Invalid task" }, { status: 400 });
  }
  const taskId = new ObjectId(id);
  if (!(await findOwnedTask(taskId, user.id))) {
    return Response.json({ error: "Task not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!isRecord(body)) {
    return Response.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const hasChecklist = "checklist" in body;
  const hasNote = "note" in body;
  const hasComment = "comment" in body;
  if (Number(hasChecklist) + Number(hasNote) + Number(hasComment) !== 1) {
    return Response.json({ error: "Update one task detail at a time" }, { status: 400 });
  }

  const db = (await clientPromise).db();
  const collection = db.collection<UserTaskDetailsDocument>("userTaskDetails");
  const filter = { taskId, userId: user.id };
  const now = new Date();

  if (hasChecklist) {
    if (!Array.isArray(body.checklist) || body.checklist.length > 50) {
      return Response.json({ error: "Checklist must contain at most 50 items" }, { status: 400 });
    }
    const checklist: ChecklistItem[] = [];
    const itemIds = new Set<string>();
    for (const entry of body.checklist) {
      if (!isRecord(entry) || typeof entry.title !== "string") {
        return Response.json({ error: "Each checklist item needs a title" }, { status: 400 });
      }
      const title = entry.title.trim();
      if (!title || title.length > 160) {
        return Response.json({ error: "Checklist titles must be 1 to 160 characters" }, { status: 400 });
      }
      const requestedId =
        typeof entry.id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(entry.id)
          ? entry.id
          : "";
      const itemId = requestedId && !itemIds.has(requestedId)
        ? requestedId
        : new ObjectId().toString();
      itemIds.add(itemId);
      checklist.push({
        id: itemId,
        title,
        done: entry.done === true,
      });
    }
    await collection.updateOne(
      filter,
      { $set: { taskId, userId: user.id, checklist, updatedAt: now } },
      { upsert: true },
    );
  } else if (hasNote) {
    if (typeof body.note !== "string" || body.note.length > 5000) {
      return Response.json({ error: "Notes must be 5000 characters or fewer" }, { status: 400 });
    }
    await collection.updateOne(
      filter,
      { $set: { taskId, userId: user.id, note: body.note, updatedAt: now } },
      { upsert: true },
    );
  } else {
    if (typeof body.comment !== "string") {
      return Response.json({ error: "Comment must be text" }, { status: 400 });
    }
    const text = body.comment.trim();
    if (!text || text.length > 1000) {
      return Response.json({ error: "Comments must be 1 to 1000 characters" }, { status: 400 });
    }
    const comment: PrivateComment = {
      id: new ObjectId().toString(),
      text,
      createdAt: now,
    };
    await collection.updateOne(
      filter,
      {
        $set: { taskId, userId: user.id, updatedAt: now },
        $push: { comments: { $each: [comment], $slice: -200 } },
      },
      { upsert: true },
    );
  }

  return Response.json(await getDetails(taskId, user.id));
}
