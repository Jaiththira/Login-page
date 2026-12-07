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

const SCHEDULED_TEMPLATES = [
  {
    title: "Weekly Sprint Planning & Backlog Grooming",
    description: "Review upcoming sprint deliverables, estimate story points, and prioritize high-impact tasks.",
    priority: "high",
    daysOffset: 1,
  },
  {
    title: "Audit API Response Times & Error Logs",
    description: "Inspect server latency metrics and verify all API routes handle edge-case payloads cleanly.",
    priority: "medium",
    daysOffset: 2,
  },
  {
    title: "Prepare Client Onboarding Checklist",
    description: "Draft step-by-step onboarding documentation and account setup checklist for new leads.",
    priority: "medium",
    daysOffset: 3,
  },
  {
    title: "Review Security & Session Expiry Rules",
    description: "Verify JWT cookie settings, password rules, and session timeout behavior across browsers.",
    priority: "high",
    daysOffset: 0,
  },
  {
    title: "Clean Up Stale Workspace Notes",
    description: "Archive outdated project notes and tag active documentation for easier team lookup.",
    priority: "low",
    daysOffset: 5,
  },
  {
    title: "Sync Q4 Milestone Deadlines on Calendar",
    description: "Align release milestones with team availability and update due dates before Monday standup.",
    priority: "low",
    daysOffset: 7,
  },
];

async function main() {
  loadEnvLocal();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI in .env.local");
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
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
    const creator = users[0];
    const creatorId = creator._id.toString();

    const docsToInsert = [];
    for (const user of users) {
      const assigneeId = user._id.toString();
      for (const tpl of SCHEDULED_TEMPLATES) {
        const existing = await tasksCollection.findOne({
          assigneeId,
          title: tpl.title,
          status: "scheduled",
        });
        if (existing) continue;

        docsToInsert.push({
          userId: creatorId,
          assigneeId,
          assigneeUsername: user.username,
          title: tpl.title,
          description: tpl.description,
          priority: tpl.priority,
          dueDate: formatDateOffset(tpl.daysOffset),
          status: "scheduled",
          progress: 0,
          completed: false,
          assignmentScope: "single",
          createdAt: new Date(),
        });
      }
    }

    if (docsToInsert.length === 0) {
      console.log(`All ${SCHEDULED_TEMPLATES.length} scheduled seed tasks already exist for all ${users.length} user(s).`);
      return;
    }

    const result = await tasksCollection.insertMany(docsToInsert);
    console.log(
      `Seeded ${result.insertedCount} scheduled task(s) across ${users.length} user(s): ${users.map((u) => u.username).join(", ")}.`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
