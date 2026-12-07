import { ObjectId } from "mongodb";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { PRIORITY_WEIGHTS, isTaskPriority, isTaskWorkflowStatus, normalizeTaskStatus } from "@/lib/task-scoring";

const reply = (body: unknown, status = 200) => Response.json(body, { status });
const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return reply({ error: "Unauthorized" }, 401);
  const db = (await clientPromise).db();
  const query = isAdminUser(user) ? {} : { assigneeId: user.id };
  const records = await db.collection("tasks").find(query).sort({ updatedAt: -1, createdAt: -1 }).toArray();
  const ids = records.map((task) => task._id);
  const updates = ids.length
    ? await db.collection("taskProgressHistory").find({ taskId: { $in: ids } }).sort({ updatedAt: -1 }).toArray()
    : [];
  const latest = new Map<string, (typeof updates)[number]>();
  for (const update of updates) if (!latest.has(String(update.taskId))) latest.set(String(update.taskId), update);
  return reply({ tasks: records.map((t) => {
    const update = latest.get(String(t._id));
    return { ...t, id: t._id.toString(), _id: undefined, status: normalizeTaskStatus(t.status, t.progress), latestComment: update?.comment ?? "", lastUpdated: update?.updatedAt ?? t.updatedAt };
  }) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return reply({ error: "Unauthorized" }, 401);
  if (!isAdminUser(user)) return reply({ error: "Only admin can create and assign tasks" }, 403);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ error: "Invalid JSON body" }, 400); }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const date = typeof body.dueDate === "string" ? body.dueDate : "";
  const startDate = typeof body.startDate === "string" ? body.startDate : new Date().toISOString().slice(0, 10);
  const progress = body.progress ?? 0;
  if (!title || title.length > 200) return reply({ error: "Task title must be between 1 and 200 characters" }, 400);
  if (description.length > 2000) return reply({ error: "Description must be at most 2000 characters" }, 400);
  if (!isTaskPriority(body.priority)) return reply({ error: "Choose a valid priority" }, 400);
  if (!isTaskWorkflowStatus(body.status)) return reply({ error: "Choose a valid status" }, 400);
  if (typeof progress !== "number" || !Number.isInteger(progress) || progress < 0 || progress > 100) return reply({ error: "Progress must be a whole number from 0 to 100" }, 400);
  if (!date || !validDate(date) || date < new Date().toISOString().slice(0, 10)) return reply({ error: "Choose a valid due date that is not in the past" }, 400);
  if (!validDate(startDate) || startDate > date) return reply({ error: "Choose a valid start date before the due date" }, 400);
  if (typeof body.assigneeId !== "string" || !ObjectId.isValid(body.assigneeId)) return reply({ error: "Choose a valid assignee" }, 400);
  const db = (await clientPromise).db();
  const assignee = await db.collection("users").findOne({ _id: new ObjectId(body.assigneeId), username: { $ne: "admin" } }, { projection: { username: 1, name: 1, email: 1 } });
  if (!assignee) return reply({ error: "Assignee account not found" }, 400);
  const now = new Date();
  const status = progress >= 100 ? "completed" : progress > 0 ? "in-progress" : "pending";
  const task = { title, description, assignedTo: new ObjectId(body.assigneeId), assigneeId: body.assigneeId, assigneeUsername: assignee.username, assigneeName: typeof assignee.name === "string" ? assignee.name : assignee.username, assigneeEmail: typeof assignee.email === "string" ? assignee.email : "", assignedBy: user.id, userId: user.id, priority: body.priority, scoreWeight: PRIORITY_WEIGHTS[body.priority], startDate, dueDate: date, status, progress, completed: status === "completed", completedAt: status === "completed" ? now : null, createdAt: now, assignedAt: now, updatedAt: now };
  const result = await db.collection("tasks").insertOne(task);
  await Promise.all([
    db.collection("taskProgressHistory").insertOne({ taskId: result.insertedId, userId: user.id, username: user.username, previousProgress: 0, newProgress: progress, status, comment: "Task assigned", updatedAt: now }),
    db.collection("taskProgress").insertOne({ taskId: result.insertedId, userId: body.assigneeId, progressPercentage: progress, status, comments: "Task assigned", updatedAt: now }),
  ]);
  return reply({ tasks: [{ ...task, id: result.insertedId.toString(), canDelete: true }] }, 201);
}
