import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import dns from "node:dns";
import { MongoClient } from "mongodb";
import { hash } from "bcryptjs";

try { dns.setServers(["8.8.8.8", "1.1.1.1"]); } catch {}
for (const line of fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (match && !match[1].startsWith("#") && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
}

const usernames = ["jaithra", "myra", "rehan", "ananya", "vihaan", "siya", "arjun", "meera", "kabir", "diya", "aarav", "admin"];
const samples = [
  ["Create Login Page", "jaithra", "high", "in-progress", 60],
  ["Develop Dashboard", "myra", "high", "scheduled", 0],
  ["Implement CRUD Operations", "rehan", "medium", "in-progress", 40],
  ["Create Registration Page", "ananya", "medium", "review", 100],
  ["Develop Task Module", "vihaan", "high", "completed", 100],
  ["Database Integration", "siya", "medium", "scheduled", 0],
  ["API Development", "arjun", "high", "in-progress", 75],
  ["UI Testing", "meera", "low", "scheduled", 0],
  ["Create Reports Page", "kabir", "medium", "in-progress", 30],
  ["Responsive Design", "diya", "low", "review", 100],
];
const weights = { low: 30, medium: 60, high: 100 };

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing");
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  try {
    const db = client.db();
    const users = db.collection("users");
    const created = [];
    const byName = new Map();
    for (const username of usernames) {
      let user = await users.findOne({ username });
      if (!user) {
        const password = `${crypto.randomBytes(9).toString("base64url")}A1!`;
        const inserted = await users.insertOne({ username, role: username === "admin" ? "admin" : "user", passwordHash: await hash(password, 12), createdAt: new Date() });
        user = { _id: inserted.insertedId, username };
        created.push({ username, password });
      }
      byName.set(username, user);
    }
    if (created.length) console.log("New seed account passwords (save these now):", JSON.stringify(created));
    const admin = byName.get("admin");
    const tasks = db.collection("tasks");
    const history = db.collection("taskProgressHistory");
    const now = new Date();
    for (let i = 0; i < samples.length; i++) {
      const [title, assigneeName, priority, status, progress] = samples[i];
      const assignee = byName.get(assigneeName);
      const due = new Date(now);
      due.setDate(due.getDate() + 7 + i);
      const dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;
      const exists = await tasks.findOne({ title, assigneeId: assignee._id.toString() });
      if (exists) {
        await tasks.updateOne({ _id: exists._id }, { $set: { assignedBy: admin._id.toString(), userId: admin._id.toString(), assignedTo: assignee._id, scoreWeight: weights[priority] } });
        continue;
      }
      const createdAt = new Date(now.getTime() - (i + 1) * 86400000);
      const doc = { title, description: `Complete and verify ${title.toLowerCase()} for the product release. Share progress notes and flag any blockers.`, assignedTo: assignee._id, assigneeId: assignee._id.toString(), assigneeUsername: assignee.username, assignedBy: admin._id.toString(), userId: admin._id.toString(), priority, scoreWeight: weights[priority], dueDate, status, progress, completed: status === "completed", completedAt: status === "completed" ? createdAt : null, createdAt, updatedAt: createdAt };
      const result = await tasks.insertOne(doc);
      await history.insertOne({ taskId: result.insertedId, userId: admin._id.toString(), previousProgress: 0, newProgress: progress, comment: "Seeded initial task progress", updatedAt: createdAt });
    }
    console.log("Task workflow seed complete. Existing matching tasks were preserved.");
  } finally { await client.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
