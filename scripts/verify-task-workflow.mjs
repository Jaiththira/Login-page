import fs from "node:fs";
import path from "node:path";
import dns from "node:dns";
import { MongoClient, ObjectId } from "mongodb";
import { SignJWT } from "jose";
try { dns.setServers(["8.8.8.8", "1.1.1.1"]); } catch {}
for (const line of fs.readFileSync(path.resolve(process.cwd(), ".env.local"), "utf8").split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if (match && !match[1].startsWith("#") && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "");
}

const client = new MongoClient(process.env.MONGODB_URI);
const base = process.env.APP_URL ?? "http://localhost:3000";
const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
async function cookie(user) {
  const token = await new SignJWT({ username: user.username, role: user.role === "admin" ? "admin" : "user" }).setProtectedHeader({ alg: "HS256" }).setSubject(user._id.toString()).setIssuedAt().setExpirationTime("5m").sign(secret);
  return `forma_session=${token}`;
}
async function call(route, user, method = "GET", payload) {
  const response = await fetch(`${base}${route}`, { method, headers: { cookie: await cookie(user), ...(payload ? { "content-type": "application/json" } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const body = await response.json();
  if (!response.ok) throw new Error(`${method} ${route} returned ${response.status}: ${JSON.stringify(body)}`);
  return body;
}
function assert(condition, message) { if (!condition) throw new Error(message); }

async function main() {
  await client.connect();
  const db = client.db();
  const admin = await db.collection("users").findOne({ role: "admin" });
  const assignees = await db.collection("users").find({ role: { $ne: "admin" }, username: { $ne: "admin" } }).sort({ createdAt: 1 }).limit(2).toArray();
  if (!admin || assignees.length < 2) throw new Error("The workflow check needs the shared Admin account and two registered user accounts.");
  const [user1, user2] = assignees;
  const taskIds = [];
  try {
    const now = new Date();
    const startDate = now.toISOString().slice(0, 10);
    const dueDate = new Date(now.getTime() + 86400000).toISOString().slice(0, 10);
    const [created1, created2] = await Promise.all([user1, user2].map((assignee, index) =>
      call("/api/tasks", admin, "POST", { title: `Workflow verification ${Date.now()}-${index + 1}`, description: "Temporary two-user permission and progress check.", priority: "medium", status: "pending", progress: 0, startDate, dueDate, assigneeId: assignee._id.toString() })
    ));
    const task1 = created1.tasks?.[0]?.id;
    const task2 = created2.tasks?.[0]?.id;
    assert(task1 && task2, "Admin task assignment did not return task IDs");
    taskIds.push(task1, task2);
    const [user1Tasks, user2Tasks] = await Promise.all([call("/api/tasks", user1), call("/api/tasks", user2)]);
    assert(user1Tasks.tasks.some((task) => task.id === task1) && !user1Tasks.tasks.some((task) => task.id === task2), "User 1 task list is not scoped to User 1");
    assert(user2Tasks.tasks.some((task) => task.id === task2) && !user2Tasks.tasks.some((task) => task.id === task1), "User 2 task list is not scoped to User 2");
    const crossUpdate = await fetch(`${base}/api/tasks/${task2}`, { method: "PATCH", headers: { cookie: await cookie(user1), "content-type": "application/json" }, body: JSON.stringify({ progress: 90 }) });
    assert(crossUpdate.status === 404, "User 1 was able to update User 2's task");
    await call(`/api/tasks/${task1}`, user1, "PATCH", { progress: 50, status: "in-progress", comment: "Reached the halfway point" });
    const adminTasks = await call("/api/tasks", admin);
    assert(adminTasks.tasks.find((task) => task.id === task1)?.progress === 50, "Admin did not see persisted 50% progress");
    assert(adminTasks.tasks.find((task) => task.id === task2)?.progress === 0, "User 2's progress changed with User 1's update");
    const history = await call(`/api/tasks/${task1}/history`, admin);
    assert(history.history?.some((entry) => entry.progress === 50 && entry.comment === "Reached the halfway point"), "Progress history/comment was not saved");
    const hiddenHistory = await fetch(`${base}/api/tasks/${task2}/history`, { headers: { cookie: await cookie(user1) } });
    assert(hiddenHistory.status === 404, "User 1 was able to view User 2's progress history");
    await call(`/api/tasks/${task1}`, user1, "PATCH", { status: "completed", comment: "Finished the task" });
    const completedTasks = await call("/api/tasks", admin);
    assert(completedTasks.tasks.find((task) => task.id === task1)?.status === "completed" && completedTasks.tasks.find((task) => task.id === task1)?.progress === 100, "User completion was not reflected in the Admin view");
    console.log("Workflow passed: common admin assignment, isolated user tasks and histories, independent progress, 50% admin refresh data, completion, and comments.");
  } finally {
    for (const taskId of taskIds) {
      await fetch(`${base}/api/tasks/${taskId}`, { method: "DELETE", headers: { cookie: await cookie(admin) } });
      await Promise.all([
        db.collection("taskProgressHistory").deleteMany({ taskId: new ObjectId(taskId) }),
        db.collection("taskProgress").deleteMany({ taskId: new ObjectId(taskId) }),
      ]);
    }
    await client.close();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
