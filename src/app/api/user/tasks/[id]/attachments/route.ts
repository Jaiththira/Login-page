import { Db, GridFSBucket, ObjectId } from "mongodb";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
]);

function getBucket(db: Db) {
  return new GridFSBucket(db, { bucketName: "userTaskAttachments" });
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
  if (!ObjectId.isValid(id)) return Response.json({ error: "Invalid task" }, { status: 400 });
  const client = await clientPromise;
  const db = client.db();
  const taskId = new ObjectId(id);
  const task = await db.collection("tasks").findOne(
    { _id: taskId, assigneeId: user.id },
    { projection: { _id: 1 } },
  );
  if (!task) return Response.json({ error: "Task not found" }, { status: 404 });

  const files = await getBucket(db)
    .find({ "metadata.taskId": id, "metadata.userId": user.id })
    .sort({ uploadDate: -1 })
    .toArray();
  return Response.json({
    attachments: files.map((file) => ({
      id: file._id.toString(),
      name: String(file.metadata?.originalName ?? file.filename),
      contentType: String(file.metadata?.contentType ?? "application/octet-stream"),
      size: file.length,
      uploadedAt: file.uploadDate,
    })),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdminUser(user)) {
    return Response.json({ error: "User-only resource" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) return Response.json({ error: "Invalid task" }, { status: 400 });
  const client = await clientPromise;
  const db = client.db();
  const taskId = new ObjectId(id);
  const task = await db.collection("tasks").findOne(
    { _id: taskId, assigneeId: user.id },
    { projection: { _id: 1 } },
  );
  if (!task) return Response.json({ error: "Task not found" }, { status: 404 });

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Choose a file to upload" }, { status: 400 });
  }
  if (file.size < 1 || file.size > MAX_FILE_SIZE) {
    return Response.json({ error: "Files must be 5 MB or smaller" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return Response.json({ error: "Use a PDF, PNG, JPEG, WebP, or plain-text file" }, { status: 400 });
  }

  const safeName = file.name.replace(/[\\/\0-\x1f\x7f]/g, "_").slice(0, 180) || "attachment";
  const stream = getBucket(db).openUploadStream(safeName, {
    metadata: {
      taskId: id,
      userId: user.id,
      originalName: safeName,
      contentType: file.type,
    },
  });
  const contents = Buffer.from(await file.arrayBuffer());
  await new Promise<void>((resolve, reject) => {
    stream.once("finish", resolve);
    stream.once("error", reject);
    stream.end(contents);
  });

  return Response.json({
    attachment: {
      id: stream.id.toString(),
      name: safeName,
      contentType: file.type,
      size: file.size,
    },
  }, { status: 201 });
}
