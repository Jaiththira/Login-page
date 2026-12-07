import fs from "node:fs";
import dns from "node:dns";
import path from "node:path";
import { MongoClient } from "mongodb";

try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Ignore if custom DNS cannot be set
}

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const PRIORITY_WEIGHTS = { high: 100, medium: 60, low: 30 };

async function syncScores(db) {
  const usersCollection = db.collection("users");
  const tasksCollection = db.collection("tasks");

  const [allUsers, allTasks] = await Promise.all([
    usersCollection.find({}, { projection: { _id: 1, username: 1 } }).toArray(),
    tasksCollection
      .find({}, { projection: { assigneeId: 1, priority: 1, progress: 1, status: 1, completed: 1 } })
      .toArray(),
  ]);

  const byUser = new Map();
  for (const t of allTasks) {
    if (typeof t.assigneeId !== "string") continue;
    const list = byUser.get(t.assigneeId) ?? [];
    list.push(t);
    byUser.set(t.assigneeId, list);
  }

  const now = new Date();
  const bulkOps = allUsers.map((u) => {
    const id = u._id.toString();
    const tasks = byUser.get(id) ?? [];
    let score = 0;
    let maxScore = 0;
    let progressSum = 0;
    let completedTasks = 0;

    for (const t of tasks) {
      const p = t.priority in PRIORITY_WEIGHTS ? t.priority : "low";
      const weight = PRIORITY_WEIGHTS[p];
      const prog =
        t.status === "completed" || t.completed
          ? 100
          : typeof t.progress === "number"
            ? Math.round(Math.min(100, Math.max(0, t.progress)))
            : 0;
      maxScore += weight;
      score += Math.round((weight * prog) / 100);
      progressSum += prog;
      if (t.status === "completed" || prog >= 100) completedTasks += 1;
    }

    const totalTasks = tasks.length;
    const efficiency = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const avgProgress = totalTasks > 0 ? Math.round(progressSum / totalTasks) : 0;

    return {
      updateOne: {
        filter: { _id: u._id },
        update: {
          $set: {
            score,
            maxScore,
            efficiency,
            avgProgress,
            totalTasks,
            completedTasks,
            scoreUpdatedAt: now,
          },
        },
      },
    };
  });

  if (bulkOps.length > 0) {
    await usersCollection.bulkWrite(bulkOps);
  }
}

async function main() {
  loadEnvLocal();
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Missing MONGODB_URI in .env.local");

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });

  await client.connect();
  try {
    const db = client.db();

    // 1. Find jaithra user(s)
    const jaithraUsers = await db
      .collection("users")
      .find({ username: { $regex: /^jaithra$/i } })
      .toArray();
    const jaithraIds = jaithraUsers.map((u) => u._id.toString());

    // 2. Delete tasks tied to jaithra
    const taskFilter = {
      $or: [
        { assigneeUsername: { $regex: /^jaithra$/i } },
        ...(jaithraIds.length > 0
          ? [{ userId: { $in: jaithraIds } }, { assigneeId: { $in: jaithraIds } }]
          : []),
      ],
    };
    const deletedTasks = await db.collection("tasks").deleteMany(taskFilter);

    // 3. Delete jaithra user account(s)
    const deletedUsers = await db
      .collection("users")
      .deleteMany({ username: { $regex: /^jaithra$/i } });

    // 4. Replace jaithra in reports, notes, inbox
    const reportsRes = await db
      .collection("reports")
      .updateMany({ author: { $regex: /^jaithra$/i } }, { $set: { author: "taskdemo02" } });
    const notesRes = await db
      .collection("notes")
      .updateMany({ author: { $regex: /^jaithra$/i } }, { $set: { author: "taskdemo02" } });
    const inboxRes = await db
      .collection("inbox")
      .updateMany({ sender: { $regex: /^jaithra$/i } }, { $set: { sender: "taskdemo02" } });

    // 5. Re-sync scores for all remaining users
    await syncScores(db);

    console.log(
      `Removed jaithra — users: ${deletedUsers.deletedCount}, tasks: ${deletedTasks.deletedCount}, reports updated: ${reportsRes.modifiedCount}, notes updated: ${notesRes.modifiedCount}, inbox updated: ${inboxRes.modifiedCount}.`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Cleanup error:", err.message);
  process.exit(1);
});
