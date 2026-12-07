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

const REMOVE_PATTERNS = [
  /^dashboard_demo_/i,
  /^taskdemo/i,
  /^jaithra$/i,
  /^jaya$/i,
];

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
    const usersCollection = db.collection("users");
    const tasksCollection = db.collection("tasks");

    const admin = await usersCollection.findOne({ username: "admin" });
    if (!admin) throw new Error("admin user not found — create it first");
    const adminId = admin._id.toString();

    const allUsers = await usersCollection
      .find({}, { projection: { _id: 1, username: 1 } })
      .toArray();

    const toRemove = allUsers.filter((u) =>
      REMOVE_PATTERNS.some((pattern) => pattern.test(u.username)),
    );
    const removeIds = toRemove.map((u) => u._id.toString());

    if (removeIds.length === 0) {
      console.log("No matching users found to remove.");
      return;
    }

    // Move tasks created by or assigned to removed users over to admin
    const taskFilter = {
      $or: [
        { userId: { $in: removeIds } },
        { assigneeId: { $in: removeIds } },
        { assigneeUsername: { $in: toRemove.map((u) => u.username) } },
      ],
    };
    const movedTasks = await tasksCollection.updateMany(taskFilter, {
      $set: {
        userId: adminId,
        assigneeId: adminId,
        assigneeUsername: "admin",
      },
    });

    // Delete the user accounts
    const deletedUsers = await usersCollection.deleteMany({
      _id: { $in: toRemove.map((u) => u._id) },
    });

    // Reassign authorship references to admin
    const nameRegexes = toRemove.map(
      (u) => new RegExp(`^${u.username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    );

    const reportsRes = nameRegexes.length
      ? await db
          .collection("reports")
          .updateMany({ author: { $in: nameRegexes } }, { $set: { author: "admin" } })
      : { modifiedCount: 0 };
    const notesRes = nameRegexes.length
      ? await db
          .collection("notes")
          .updateMany({ author: { $in: nameRegexes } }, { $set: { author: "admin" } })
      : { modifiedCount: 0 };
    const inboxRes = nameRegexes.length
      ? await db
          .collection("inbox")
          .updateMany({ sender: { $in: nameRegexes } }, { $set: { sender: "admin" } })
      : { modifiedCount: 0 };

    console.log(
      `Removed ${deletedUsers.deletedCount} user(s): ${toRemove.map((u) => u.username).join(", ")}.`,
    );
    console.log(
      `Tasks moved to admin: ${movedTasks.modifiedCount}. Reports: ${reportsRes.modifiedCount}, notes: ${notesRes.modifiedCount}, inbox: ${inboxRes.modifiedCount}.`,
    );

    const remaining = await usersCollection
      .find({}, { projection: { username: 1 } })
      .toArray();
    console.log(
      `Remaining users (${remaining.length}): ${remaining.map((u) => u.username).join(", ")}`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Cleanup error:", err.message);
  process.exit(1);
});
