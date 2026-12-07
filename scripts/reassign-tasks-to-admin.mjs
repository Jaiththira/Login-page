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
    const admin = await db.collection("users").findOne({ username: "admin" });
    if (!admin) throw new Error("admin user not found");
    const adminId = admin._id.toString();

    const result = await db.collection("tasks").updateMany(
      { assigneeId: { $ne: adminId } },
      { $set: { assigneeId: adminId, assigneeUsername: "admin" } },
    );

    const remaining = await db
      .collection("tasks")
      .countDocuments({ assigneeId: { $ne: adminId } });

    console.log(
      `Reassigned ${result.modifiedCount} task(s) to admin (${result.matchedCount} matched). Tasks not assigned to admin: ${remaining}.`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Reassign error:", err.message);
  process.exit(1);
});
