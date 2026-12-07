import { ObjectId } from "mongodb";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return Response.json({ error: "Invalid task" }, { status: 400 });
  const db = (await clientPromise).db();
  const task = await db.collection("tasks").findOne({ _id: new ObjectId(id) }, { projection: { assigneeId: 1 } });
  if (!task || (!isAdminUser(user) && task.assigneeId !== user.id)) {
    return Response.json({ error: "Task not found" }, { status: 404 });
  }
  const history = await db.collection("taskProgressHistory").find({ taskId: new ObjectId(id) }).sort({ updatedAt: -1 }).toArray();
  return Response.json({ history: history.map((entry) => ({
    id: entry._id.toString(),
    username: String(entry.username ?? ""),
    status: String(entry.newStatus ?? ""),
    progress: Number(entry.newProgress ?? 0),
    comment: String(entry.comment ?? ""),
    updatedAt: entry.updatedAt,
  })) });
}
