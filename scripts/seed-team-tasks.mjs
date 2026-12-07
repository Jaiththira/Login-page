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

function formatDateOffset(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const TEAM_TASKS = [
  {
    title: "Finalize Q4 Release Checklist",
    description: "Coordinate final QA sign-off across engineering and product leads.",
    priority: "high",
    status: "scheduled",
    progress: 0,
    daysOffset: 2,
  },
  {
    title: "Design Mobile Filter Bar Layout",
    description: "Ensure filter chips and search input stack cleanly on small screens.",
    priority: "medium",
    status: "in-progress",
    progress: 50,
    daysOffset: 3,
  },
  {
    title: "Review Analytics KPI Calculations",
    description: "Validate velocity, efficiency, and on-time submission metrics.",
    priority: "high",
    status: "review",
    progress: 85,
    daysOffset: 1,
  },
  {
    title: "Publish Onboarding Guide for New Members",
    description: "Share workspace guide covering tasks, calendar deadlines, and scoring.",
    priority: "low",
    status: "completed",
    progress: 100,
    daysOffset: 0,
  },
];

async function main() {
  loadEnvLocal();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI in .env.local");
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });

  await client.connect();
  try {
    const db = client.db();
    const users = await db
      .collection("users")
      .find({}, { projection: { _id: 1, username: 1 } })
      .sort({ createdAt: 1 })
      .toArray();

    if (users.length === 0) {
      console.log("No users found. Sign up first.");
      return;
    }

    const tasksCollection = db.collection("tasks");
    const docsToInsert = [];

    // Create cross-user tasks so every user can filter and view tasks assigned across teammates
    const primaryCreators = users.slice(0, Math.min(3, users.length));
    const targetAssignees = users.slice(0, Math.min(6, users.length));

    for (const creator of primaryCreators) {
      const creatorId = creator._id.toString();
      for (let i = 0; i < TEAM_TASKS.length; i++) {
        const tpl = TEAM_TASKS[i];
        const assignee = targetAssignees[(i + 1) % targetAssignees.length];
        const assigneeId = assignee._id.toString();

        const exists = await tasksCollection.findOne({
          userId: creatorId,
          assigneeId,
          title: tpl.title,
        });
        if (exists) continue;

        docsToInsert.push({
          userId: creatorId,
          assigneeId,
          assigneeUsername: assignee.username,
          title: tpl.title,
          description: tpl.description,
          priority: tpl.priority,
          dueDate: formatDateOffset(tpl.daysOffset),
          status: tpl.status,
          progress: tpl.progress,
          completed: tpl.status === "completed",
          assignmentScope: "single",
          createdAt: new Date(),
        });
      }
    }

    if (docsToInsert.length === 0) {
      console.log("Team cross-assigned seed tasks already exist.");
      return;
    }

    const result = await tasksCollection.insertMany(docsToInsert);
    console.log(`Seeded ${result.insertedCount} cross-assigned team task(s).`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Team seed error:", err.message);
  process.exit(1);
});
