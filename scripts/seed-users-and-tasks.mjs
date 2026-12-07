import fs from "node:fs";
import dns from "node:dns";
import path from "node:path";
import crypto from "node:crypto";
import { MongoClient } from "mongodb";
import { hash } from "bcryptjs";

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

const NEW_USERS = [
  "aarav",
  "diya",
  "kabir",
  "meera",
  "arjun",
  "siya",
  "vihaan",
  "ananya",
  "rehan",
  "myra",
];

const TASK_TEMPLATES = [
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
  {
    title: "Audit User Permission Roles",
    description: "Verify admin, editor, and viewer roles across all workspace modules.",
    priority: "high",
    status: "in-progress",
    progress: 40,
    daysOffset: 4,
  },
  {
    title: "Optimize Dashboard Load Time",
    description: "Reduce initial render time by lazy-loading non-critical widgets.",
    priority: "medium",
    status: "scheduled",
    progress: 10,
    daysOffset: 5,
  },
  {
    title: "Write API Rate-Limit Documentation",
    description: "Document thresholds, headers, and retry guidance for public endpoints.",
    priority: "low",
    status: "review",
    progress: 75,
    daysOffset: 2,
  },
  {
    title: "Prepare Weekly Status Report",
    description: "Summarize completed tasks, blockers, and upcoming priorities for stakeholders.",
    priority: "medium",
    status: "scheduled",
    progress: 0,
    daysOffset: 1,
  },
  {
    title: "Migrate Legacy Task Records",
    description: "Move archived tasks into the new schema with normalized status fields.",
    priority: "high",
    status: "in-progress",
    progress: 35,
    daysOffset: 6,
  },
  {
    title: "Build Notification Preferences Page",
    description: "Let users choose email and in-app alerts for assignments and due dates.",
    priority: "medium",
    status: "scheduled",
    progress: 0,
    daysOffset: 7,
  },
  {
    title: "Conduct Accessibility Audit",
    description: "Check keyboard navigation, contrast ratios, and screen-reader labels.",
    priority: "low",
    status: "review",
    progress: 90,
    daysOffset: 2,
  },
  {
    title: "Draft Q1 Roadmap Proposal",
    description: "Outline milestones, owners, and dependencies for the next planning cycle.",
    priority: "high",
    status: "scheduled",
    progress: 15,
    daysOffset: 8,
  },
  {
    title: "Refactor Score Calculation Logic",
    description: "Centralize point weighting so scoring stays consistent across modules.",
    priority: "medium",
    status: "in-progress",
    progress: 60,
    daysOffset: 3,
  },
  {
    title: "Set Up Staging Environment",
    description: "Provision staging DB, env vars, and seed data for pre-release testing.",
    priority: "high",
    status: "scheduled",
    progress: 0,
    daysOffset: 4,
  },
  {
    title: "Document Calendar Integration",
    description: "Explain how task due dates sync with the calendar module.",
    priority: "low",
    status: "completed",
    progress: 100,
    daysOffset: 0,
  },
  {
    title: "Review Pull Request Backlog",
    description: "Triage open PRs, request reviews, and merge low-risk changes.",
    priority: "medium",
    status: "in-progress",
    progress: 45,
    daysOffset: 2,
  },
  {
    title: "Create User Feedback Survey",
    description: "Draft questions covering task flow, scoring, and overall satisfaction.",
    priority: "low",
    status: "scheduled",
    progress: 5,
    daysOffset: 9,
  },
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

    // 1. Create new users (skip ones that already exist)
    const credentials = [];
    const assignees = [];
    for (const username of NEW_USERS) {
      const existing = await usersCollection.findOne({ username });
      if (existing) {
        assignees.push({ id: existing._id.toString(), username });
        continue;
      }
      const password = `${crypto.randomBytes(6).toString("base64url")}A1!`;
      const result = await usersCollection.insertOne({
        username,
        passwordHash: await hash(password, 12),
        createdAt: new Date(),
      });
      assignees.push({ id: result.insertedId.toString(), username });
      credentials.push({ username, password });
    }

    if (credentials.length > 0) {
      console.log("Created users:");
      for (const cred of credentials) {
        console.log(`  ${cred.username} / ${cred.password}`);
      }
    } else {
      console.log("All seed users already exist.");
    }

    // 2. Seed tasks created by admin and assigned across the new users
    const docsToInsert = [];
    for (let i = 0; i < TASK_TEMPLATES.length; i++) {
      const tpl = TASK_TEMPLATES[i];
      const assignee = assignees[i % assignees.length];

      const exists = await tasksCollection.findOne({
        userId: adminId,
        assigneeId: assignee.id,
        title: tpl.title,
      });
      if (exists) continue;

      docsToInsert.push({
        userId: adminId,
        assigneeId: assignee.id,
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

    if (docsToInsert.length > 0) {
      const result = await tasksCollection.insertMany(docsToInsert);
      console.log(`Seeded ${result.insertedCount} task(s) assigned by admin.`);
    } else {
      console.log("Admin seed tasks already exist.");
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
