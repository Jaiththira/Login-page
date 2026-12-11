import fs from "node:fs";
import dns from "node:dns";
import path from "node:path";
import { hash } from "bcryptjs";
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

const ADMIN_ASSIGNED_TEMPLATES = [
  // Scheduled submodule
  {
    title: "Prepare Sprint Kickoff Specification",
    description: "Assigned by admin: outline deliverables, milestones, and acceptance criteria.",
    priority: "high",
    status: "scheduled",
    progress: 0,
    daysOffset: 2,
    comment: "Task assigned by admin in Scheduled",
  },
  {
    title: "Set Up Environment & Test Credentials",
    description: "Assigned by admin: verify local configuration and test user access.",
    priority: "medium",
    status: "scheduled",
    progress: 0,
    daysOffset: 4,
    comment: "Task assigned by admin in Scheduled",
  },

  // In Progress submodule
  {
    title: "Implement Responsive Submodule Cards",
    description: "Assigned by admin: update progress slider as each layout breakpoint is verified.",
    priority: "high",
    status: "in-progress",
    progress: 50,
    daysOffset: 3,
    comment: "User started work and updated progress to 50%",
  },
  {
    title: "Refine API Validation & Error Feedback",
    description: "Assigned by admin: validate status transitions and return clear messages.",
    priority: "medium",
    status: "in-progress",
    progress: 70,
    daysOffset: 5,
    comment: "User updated progress to 70%",
  },

  // Review submodule
  {
    title: "Submit Calendar Deadline Indicators for QA",
    description: "Assigned by admin: user reached 100% progress and submitted for admin review.",
    priority: "high",
    status: "review",
    progress: 100,
    daysOffset: 1,
    comment: "User completed work (100%) and submitted for review",
  },
  {
    title: "Verify Dashboard Module Summary Metrics",
    description: "Assigned by admin: ready for final admin approval to move to Completed.",
    priority: "low",
    status: "review",
    progress: 100,
    daysOffset: 2,
    comment: "User submitted for review",
  },

  // Completed submodule
  {
    title: "Onboard Workspace & Complete Profile Setup",
    description: "Assigned by admin: reviewed and approved as Completed.",
    priority: "medium",
    status: "completed",
    progress: 100,
    daysOffset: 1,
    comment: "Approved and marked Completed by admin",
  },
  {
    title: "Complete Initial Security & Auth Walkthrough",
    description: "Assigned by admin: verified JWT session and logout flow.",
    priority: "high",
    status: "completed",
    progress: 100,
    daysOffset: 0,
    comment: "Approved and marked Completed by admin",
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
  const targetUsername = process.argv[2]?.trim();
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
    const historyCollection = db.collection("taskProgressHistory");

    // 1. Ensure admin user exists
    let adminUser = await usersCollection.findOne({ username: "admin" });
    if (!adminUser) {
      if (targetUsername) {
        throw new Error("Cannot seed one user's tasks without an existing admin account.");
      }
      const initialPassword = process.env.ADMIN_SEED_PASSWORD;
      if (
        !initialPassword ||
        initialPassword.length < 12 ||
        Buffer.byteLength(initialPassword) > 72
      ) {
        throw new Error(
          "Set ADMIN_SEED_PASSWORD to a password of 12-72 bytes before creating the admin account.",
        );
      }
      const passwordHash = await hash(initialPassword, 12);
      const insertAdmin = await usersCollection.insertOne({
        username: "admin",
        passwordHash,
        role: "admin",
        createdAt: new Date(),
      });
      adminUser = { _id: insertAdmin.insertedId, username: "admin", role: "admin" };
      console.log("Created the admin account using ADMIN_SEED_PASSWORD.");
    } else if (adminUser.role !== "admin") {
      await usersCollection.updateOne({ _id: adminUser._id }, { $set: { role: "admin" } });
    }

    const adminId = adminUser._id.toString();

    // 2. Fetch all non-admin users
    let targetUsers;
    if (targetUsername) {
      const target = await usersCollection.findOne(
        { username: targetUsername, role: { $ne: "admin" } },
        { projection: { _id: 1, username: 1 } },
      );
      if (!target) throw new Error(`Regular user "${targetUsername}" was not found.`);
      targetUsers = [target];
    } else {
      targetUsers = await usersCollection
        .find({ username: { $ne: "admin" } }, { projection: { _id: 1, username: 1 } })
        .sort({ createdAt: 1 })
        .toArray();
    }

    if (targetUsers.length === 0) {
      console.log("No non-admin users found to assign tasks to.");
      return;
    }

    const now = new Date();
    let insertedTasks = 0;

    for (const target of targetUsers) {
      const assigneeId = target._id.toString();
      for (const tpl of ADMIN_ASSIGNED_TEMPLATES) {
        const existing = await tasksCollection.findOne({
          assigneeId,
          title: tpl.title,
        });
        if (existing) continue;

        const doc = {
          title: tpl.title,
          description: tpl.description,
          assignedTo: target._id,
          assigneeId,
          assigneeUsername: target.username,
          assignedBy: adminId,
          userId: adminId,
          priority: tpl.priority,
          scoreWeight: PRIORITY_WEIGHTS[tpl.priority],
          dueDate: formatDateOffset(tpl.daysOffset),
          status: tpl.status,
          progress: tpl.progress,
          completed: tpl.status === "completed",
          completedAt: tpl.status === "completed" ? now : null,
          createdAt: now,
          updatedAt: now,
        };

        const res = await tasksCollection.insertOne(doc);
        await historyCollection.insertOne({
          taskId: res.insertedId,
          userId: tpl.status === "scheduled" ? adminId : assigneeId,
          username: tpl.status === "scheduled" ? "admin" : target.username,
          previousStatus: "scheduled",
          newStatus: tpl.status,
          previousProgress: 0,
          newProgress: tpl.progress,
          comment: tpl.comment,
          updatedAt: now,
        });
        insertedTasks += 1;
      }
    }

    await syncScores(db);
    console.log(
      `Seeded ${insertedTasks} admin-assigned task(s) across ${targetUsers.length} user(s) covering Scheduled, In Progress, Review, and Completed submodules, and synced user scores.`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Seed admin tasks error:", err.message);
  process.exit(1);
});
