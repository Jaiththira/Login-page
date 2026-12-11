import { GridFSBucket, ObjectId, type Db } from "mongodb";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

function getBucket(db: Db) {
  return new GridFSBucket(db, { bucketName: "userTaskAttachments" });
}

async function findOwnedAttachment(
  db: Db,
  taskId: ObjectId,
  fileId: ObjectId,
  userId: string,
) {
  const task = await db.collection("tasks").findOne(
    { _id: taskId, assigneeId: userId },
    { projection: { _id: 1 } },
  );
  if (!task) return null;

  const [file] = await getBucket(db)
    .find({ _id: fileId, "metadata.taskId": taskId.toString(), "metadata.userId": userId })
    .limit(1)
    .toArray();
  return file ?? null;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdminUser(user)) {
    return Response.json({ error: "User-only resource" }, { status: 403 });
  }

  const { id, fileId } = await context.params;
  if (!ObjectId.isValid(id) || !ObjectId.isValid(fileId)) {
    return Response.json({ error: "Invalid attachment" }, { status: 400 });
  }
  const db = (await clientPromise).db();
  const file = await findOwnedAttachment(db, new ObjectId(id), new ObjectId(fileId), user.id);
  if (!file) return Response.json({ error: "Attachment not found" }, { status: 404 });

  const chunks: Buffer[] = [];
  for await (const chunk of getBucket(db).openDownloadStream(file._id)) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const content = Buffer.concat(chunks);
  const name = String(file.metadata?.originalName ?? file.filename);
  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": String(file.metadata?.contentType ?? "application/octet-stream"),
      "Content-Length": String(content.byteLength),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; fileId: string }> },
) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdminUser(user)) {
    return Response.json({ error: "User-only resource" }, { status: 403 });
  }

  const { id, fileId } = await context.params;
  if (!ObjectId.isValid(id) || !ObjectId.isValid(fileId)) {
    return Response.json({ error: "Invalid attachment" }, { status: 400 });
  }
  const db = (await clientPromise).db();
  const file = await findOwnedAttachment(db, new ObjectId(id), new ObjectId(fileId), user.id);
  if (!file) return Response.json({ error: "Attachment not found" }, { status: 404 });

  await getBucket(db).delete(file._id);
  return Response.json({ success: true });
}
