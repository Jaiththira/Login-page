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

const PRIORITY_WEIGHTS = { high: 100, medium: 60, low: 30 };

const STATUS_TEMPLATES = [
  // In Progress
  {
    title: "Build Responsive Dashboard Module Cards",
    description: "Implement live summary metrics and status badges for all workspace modules.",
    priority: "high",
    status: "in-progress",
    progress: 55,
    daysOffset: 2,
  },
  {
    title: "Optimize MongoDB Query Indexes for Tasks",
    description: "Add compound indexes on assigneeId and status to speed up board loading.",
    priority: "medium",
    status: "in-progress",
    progress: 40,
    daysOffset: 4,
  },
  {
    title: "Update User Directory Search Filtering",
    description: "Refine instant search across task titles, descriptions, and assignee usernames.",
    priority: "low",
    status: "in-progress",
    progress: 65,
    daysOffset: 3,
  },

  // Review
  {
    title: "Verify Calendar Due-Date Status Indicators",
    description: "Check submitted-before, submitted-after, and overdue badge colors across months.",
    priority: "high",
    status: "review",
    progress: 85,
    daysOffset: 1,
  },
  {
    title: "QA Task Progress Slider & Score Sync",
    description: "Confirm optimistic score updates match persisted MongoDB user score summaries.",
    priority: "medium",
    status: "review",
    progress: 80,
    daysOffset: 2,
  },
  {
    title: "Review Sidebar Collapse & Dropdown Accessibility",
    description: "Test keyboard navigation, aria-expanded states, and mobile drawer behavior.",
    priority: "low",
    status: "review",
    progress: 75,
    daysOffset: 5,
  },

  // Completed
  {
    title: "Configure JWT HttpOnly Session Authentication",
    description: "Completed HS256 token signing and verification with Remember Me cookie support.",
    priority: "high",
    status: "completed",
    progress: 100,
    daysOffset: 1, // submitted before due date
  },
  {
    title: "Deploy Task Creation & Multi-Assignee API",
    description: "Delivered single, multi-user, and all-user task assignment endpoints.",
    priority: "medium",
    status: "completed",
    progress: 100,
    daysOffset: -2, // submitted after due date
  },
  {
    title: "Set Up Tailwind v4 Global Styling",
    description: "Configured base typography, surface colors, and responsive layout utilities.",
    priority: "low",
    status: "completed",
    progress: 100,
    daysOffset: 0,
  },
];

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
      console.log("No users found in database. Please sign up at /signup first.");
      return;
    }

    const tasksCollection = db.collection("tasks");
    const creatorId = users[0]._id.toString();

    const docsToInsert = [];
    const countsByStatus = { "in-progress": 0, review: 0, completed: 0 };

    for (const user of users) {
      const assigneeId = user._id.toString();
      for (const tpl of STATUS_TEMPLATES) {
        const existing = await tasksCollection.findOne({
          assigneeId,
          title: tpl.title,
          status: tpl.status,
        });
        if (existing) continue;

        countsByStatus[tpl.status] += 1;
        docsToInsert.push({
          userId: creatorId,
          assigneeId,
          assigneeUsername: user.username,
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
      console.log(`All seed tasks for in-progress, review, and completed already exist for all ${users.length} user(s).`);
    } else {
      const result = await tasksCollection.insertMany(docsToInsert);
      await syncScores(db);
      console.log(
        `Seeded ${result.insertedCount} task(s) across ${users.length} user(s) [in-progress: ${countsByStatus["in-progress"]}, review: ${countsByStatus.review}, completed: ${countsByStatus.completed}] and synced user scores.`,
      );
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
