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

const SPEC_TASKS = [
  { title: "Create Login Page", assignee: "jaithra", priority: "high", status: "in-progress", progress: 60, daysOffset: 4, description: "Build the login screen with validation and session handling." },
  { title: "Develop Dashboard", assignee: "myra", priority: "high", status: "scheduled", progress: 0, daysOffset: 7, description: "Create the main dashboard layout with summary widgets." },
  { title: "Implement CRUD Operations", assignee: "rehan", priority: "medium", status: "in-progress", progress: 40, daysOffset: 5, description: "Add create, read, update, and delete flows for task records." },
  { title: "Create Registration Page", assignee: "ananya", priority: "medium", status: "review", progress: 100, daysOffset: 2, description: "Implement the sign-up form and account creation endpoint." },
  { title: "Develop Task Module", assignee: "vihaan", priority: "high", status: "completed", progress: 100, daysOffset: 1, description: "Deliver the task board with status columns and filters." },
  { title: "Database Integration", assignee: "siya", priority: "medium", status: "scheduled", progress: 0, daysOffset: 9, description: "Connect the app to MongoDB and define collection schemas." },
  { title: "API Development", assignee: "arjun", priority: "high", status: "in-progress", progress: 75, daysOffset: 3, description: "Build REST endpoints for tasks, users, and progress updates." },
  { title: "UI Testing", assignee: "meera", priority: "low", status: "scheduled", progress: 0, daysOffset: 8, description: "Verify layouts, interactions, and edge cases across pages." },
  { title: "Create Reports Page", assignee: "kabir", priority: "medium", status: "in-progress", progress: 30, daysOffset: 6, description: "Add a reports view with task and score summaries." },
  { title: "Responsive Design", assignee: "diya", priority: "low", status: "review", progress: 100, daysOffset: 10, description: "Make all modules usable on mobile and tablet screens." },
];

function formatDateOffset(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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
    const usersCollection = db.collection("users");
    const tasksCollection = db.collection("tasks");

    const admin = await usersCollection.findOne({ username: "admin" });
    if (!admin) throw new Error("admin user not found — create it first");
    const adminId = admin._id.toString();

    const docsToInsert = [];
    const missing = [];

    for (const spec of SPEC_TASKS) {
      const assignee = await usersCollection.findOne({
        username: spec.assignee,
      });
      if (!assignee) {
        missing.push(spec.assignee);
        continue;
      }
      const assigneeId = assignee._id.toString();

      const exists = await tasksCollection.findOne({
        userId: adminId,
        assigneeId,
        title: spec.title,
      });
      if (exists) continue;

      docsToInsert.push({
        userId: adminId,
        assigneeId,
        assigneeUsername: spec.assignee,
        title: spec.title,
        description: spec.description,
        priority: spec.priority,
        dueDate: formatDateOffset(spec.daysOffset),
        status: spec.status,
        progress: spec.progress,
        completed: spec.status === "completed",
        completedAt: spec.status === "completed" ? new Date() : null,
        assignmentScope: "single",
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    if (missing.length > 0) {
      console.log(`Skipped (user not found): ${missing.join(", ")}`);
    }

    if (docsToInsert.length > 0) {
      const result = await tasksCollection.insertMany(docsToInsert);
      console.log(`Seeded ${result.insertedCount} spec task(s) assigned by admin.`);
    } else {
      console.log("Spec seed tasks already exist.");
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
