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

const LEADS_SEED = [
  {
    name: "Aarav Mehta",
    company: "Northstar Cloud",
    email: "aarav@northstarcloud.io",
    status: "new",
    value: "$18,500",
    source: "Website",
    lastContact: "2026-11-25",
  },
  {
    name: "Priya Nair",
    company: "Vertex Systems",
    email: "priya.nair@vertexsys.com",
    status: "contacted",
    value: "$32,000",
    source: "Referral",
    lastContact: "2026-11-24",
  },
  {
    name: "Daniel Brooks",
    company: "Harbor Logistics",
    email: "dbrooks@harborlog.com",
    status: "qualified",
    value: "$45,000",
    source: "LinkedIn",
    lastContact: "2026-11-23",
  },
  {
    name: "Elena Rostova",
    company: "Kestrel Bio",
    email: "elena@kestrelbio.org",
    status: "won",
    value: "$64,000",
    source: "Partner",
    lastContact: "2026-11-22",
  },
  {
    name: "Marcus Chen",
    company: "Cobalt Retail",
    email: "mchen@cobaltretail.co",
    status: "qualified",
    value: "$27,500",
    source: "Webinar",
    lastContact: "2026-11-25",
  },
  {
    name: "Sofia Alvarez",
    company: "Solstice Energy",
    email: "sofia@solsticeenergy.com",
    status: "new",
    value: "$21,000",
    source: "Inbound",
    lastContact: "2026-11-26",
  },
];

const COMPANIES_SEED = [
  {
    name: "Northstar Cloud",
    industry: "Cloud Infrastructure",
    tier: "enterprise",
    employees: "450+",
    revenue: "$42M ARR",
    location: "Bengaluru",
    contact: "Aarav Mehta",
  },
  {
    name: "Vertex Systems",
    industry: "Enterprise SaaS",
    tier: "enterprise",
    employees: "620+",
    revenue: "$68M ARR",
    location: "Hyderabad",
    contact: "Priya Nair",
  },
  {
    name: "Harbor Logistics",
    industry: "Supply Chain",
    tier: "growth",
    employees: "180",
    revenue: "$14M ARR",
    location: "Mumbai",
    contact: "Daniel Brooks",
  },
  {
    name: "Kestrel Bio",
    industry: "Biotech",
    tier: "partner",
    employees: "95",
    revenue: "$9.5M ARR",
    location: "Pune",
    contact: "Elena Rostova",
  },
  {
    name: "Cobalt Retail",
    industry: "E-Commerce",
    tier: "growth",
    employees: "240",
    revenue: "$19M ARR",
    location: "Delhi NCR",
    contact: "Marcus Chen",
  },
  {
    name: "Solstice Energy",
    industry: "CleanTech",
    tier: "startup",
    employees: "42",
    revenue: "$3.2M ARR",
    location: "Chennai",
    contact: "Sofia Alvarez",
  },
];

const REPORTS_SEED = [
  {
    title: "Q4 Sprint Velocity & Completion Summary",
    category: "sprint",
    author: "jaya",
    period: "Nov 2026",
    metric: "84% on-time",
    summary: "Tracks sprint burndown, completed tasks, and review turnaround across all assignees.",
  },
  {
    title: "Team Dynamic Score & Efficiency Report",
    category: "performance",
    author: "taskdemo02",
    period: "Nov 2026",
    metric: "92% efficiency",
    summary: "Weighted priority score breakdown across High (100), Medium (60), and Low (30) tasks.",
  },
  {
    title: "Auth & Session Security Audit",
    category: "security",
    author: "jaya",
    period: "Nov 2026",
    metric: "0 critical issues",
    summary: "Verification of JWT httpOnly cookies, bcrypt cost-12 hashing, and input validation.",
  },
  {
    title: "Pipeline Revenue & Lead Conversion Forecast",
    category: "finance",
    author: "taskdemo01",
    period: "Q4 2026",
    metric: "$208K pipeline",
    summary: "Projected ARR impact from qualified and won leads across enterprise and growth tiers.",
  },
  {
    title: "Weekly Overdue & Due-Date Compliance",
    category: "sprint",
    author: "taskdemo03",
    period: "Week 48",
    metric: "91% before due",
    summary: "Highlights tasks submitted before vs. after due-date deadlines in Calendar.",
  },
];

const ANALYTICS_SEED = [
  {
    title: "Task Completion Velocity",
    category: "velocity",
    value: "24 tasks / wk",
    trend: "+14%",
    target: "20 tasks / wk",
    detail: "Steady upward trend in completed tasks following multi-assignee rollout.",
  },
  {
    title: "Average Team Efficiency",
    category: "productivity",
    value: "86%",
    trend: "+6%",
    target: "80%",
    detail: "Ratio of earned priority points to maximum possible points across active users.",
  },
  {
    title: "On-Time Submission Rate",
    category: "quality",
    value: "91%",
    trend: "+9%",
    target: "85%",
    detail: "Percentage of tasks moved to Completed on or before their scheduled due date.",
  },
  {
    title: "Active Workspace Engagement",
    category: "engagement",
    value: "24 active users",
    trend: "+18%",
    target: "20 users",
    detail: "Registered team members actively updating task progress and scores.",
  },
  {
    title: "Review Cycle Turnaround",
    category: "velocity",
    value: "1.4 days",
    trend: "-22%",
    target: "2.0 days",
    detail: "Average time tasks spend in Review before moving to Completed.",
  },
  {
    title: "High-Priority Focus Ratio",
    category: "quality",
    value: "38%",
    trend: "+4%",
    target: "35%",
    detail: "Share of completed work dedicated to High-priority (100 pt) deliverables.",
  },
];

const NOTES_SEED = [
  {
    title: "Q4 Product Roadmap & Priorities",
    category: "meeting",
    author: "jaya",
    updatedAt: "2026-11-26",
    summary: "Aligned on task scoring weights, calendar deadline indicators, and module summaries.",
  },
  {
    title: "Forma UI Color & Spacing Tokens",
    category: "design",
    author: "taskdemo02",
    updatedAt: "2026-11-25",
    summary: "Primary accent #4e86e8, surface #f7f8fb, card borders #edf0f4, status badges.",
  },
  {
    title: "MongoDB Atlas SRV & DNS Notes",
    category: "engineering",
    author: "jaya",
    updatedAt: "2026-11-24",
    summary: "Configured public DNS fallback (8.8.8.8, 1.1.1.1) for local Windows SRV resolution.",
  },
  {
    title: "Code Review & QA Checklist",
    category: "process",
    author: "taskdemo01",
    updatedAt: "2026-11-23",
    summary: "Verify TypeScript types, responsive breakpoints, and status transitions before merging.",
  },
  {
    title: "Sprint Retro Action Items",
    category: "meeting",
    author: "taskdemo03",
    updatedAt: "2026-11-22",
    summary: "Add quick status actions inside Scheduled tasks and streamline sidebar navigation.",
  },
];

const INTEGRATIONS_SEED = [
  {
    name: "MongoDB Atlas",
    category: "storage",
    status: "Connected",
    provider: "Database Cluster",
    syncRate: "Real-time",
    detail: "Primary persistence for users, tasks, scores, and workspace modules.",
  },
  {
    name: "JWT Session Auth",
    category: "connected",
    status: "Active",
    provider: "jose HS256",
    syncRate: "HttpOnly Cookie",
    detail: "Signed authentication tokens with 24h default and 30d remembered sessions.",
  },
  {
    name: "Slack Notifications",
    category: "webhook",
    status: "Available",
    provider: "Messaging",
    syncRate: "On task update",
    detail: "Send instant channel alerts when tasks move to Review or Completed.",
  },
  {
    name: "GitHub Issues Sync",
    category: "available",
    status: "Available",
    provider: "Developer Tools",
    syncRate: "Every 15m",
    detail: "Mirror repository issues and pull request statuses into Forma tasks.",
  },
  {
    name: "Google Calendar Sync",
    category: "connected",
    status: "Connected",
    provider: "Calendar",
    syncRate: "2-way sync",
    detail: "Keep scheduled due dates and deadlines synchronized with team calendars.",
  },
];

const INBOX_SEED = [
  {
    title: "Task moved to Review: Verify Calendar Due-Date Indicators",
    category: "update",
    sender: "taskdemo02",
    time: "10m ago",
    detail: "Ready for final check on submitted-before and submitted-after badges.",
  },
  {
    title: "@jaya mentioned you in Weekly Sprint Planning",
    category: "mention",
    sender: "jaya",
    time: "42m ago",
    detail: "Please review the high-priority items scheduled for tomorrow's standup.",
  },
  {
    title: "Deadline Alert: Review Security & Session Expiry Rules",
    category: "alert",
    sender: "Forma Bot",
    time: "2h ago",
    detail: "Task due date is today — move to In Progress or Completed when ready.",
  },
  {
    title: "New Lead Assigned: Sofia Alvarez (Solstice Energy)",
    category: "unread",
    sender: "CRM Sync",
    time: "3h ago",
    detail: "Inbound lead ($21,000) added to the Leads pipeline for follow-up.",
  },
  {
    title: "Score Leaderboard Updated (+140 pts this week)",
    category: "unread",
    sender: "Scoring Engine",
    time: "Yesterday",
    detail: "Your dynamic score efficiency rose to 86% across completed tasks.",
  },
];

async function seedCollection(db, name, items, uniqueField) {
  const col = db.collection(name);
  let inserted = 0;
  for (const item of items) {
    const exists = await col.findOne({ [uniqueField]: item[uniqueField] });
    if (!exists) {
      await col.insertOne({ ...item, createdAt: new Date() });
      inserted += 1;
    }
  }
  return inserted;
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
    const leadsCount = await seedCollection(db, "leads", LEADS_SEED, "email");
    const companiesCount = await seedCollection(db, "companies", COMPANIES_SEED, "name");
    const reportsCount = await seedCollection(db, "reports", REPORTS_SEED, "title");
    const analyticsCount = await seedCollection(db, "analytics", ANALYTICS_SEED, "title");
    const notesCount = await seedCollection(db, "notes", NOTES_SEED, "title");
    const integrationsCount = await seedCollection(db, "integrations", INTEGRATIONS_SEED, "name");
    const inboxCount = await seedCollection(db, "inbox", INBOX_SEED, "title");

    console.log(
      `Seeded modules — leads: ${leadsCount}, companies: ${companiesCount}, reports: ${reportsCount}, analytics: ${analyticsCount}, notes: ${notesCount}, integrations: ${integrationsCount}, inbox: ${inboxCount}.`,
    );
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Module seed error:", err.message);
  process.exit(1);
});
