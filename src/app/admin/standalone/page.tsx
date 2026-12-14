import { redirect } from "next/navigation";
import clientPromise from "@/lib/mongodb";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import { getUserDirectory } from "@/lib/users";
import {
  isTaskPriority,
  normalizeTaskStatus,
  resolveTaskProgress,
} from "@/lib/task-scoring";
import type { TaskStatus } from "@/lib/task-scoring";
import StandaloneAdminDashboard from "./StandaloneAdminDashboard";
import type { AdminTask, AdminUser } from "../AdminPanel";

export const metadata = { title: "Standalone Admin Dashboard" };

export default async function StandaloneAdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!isAdminUser(user)) redirect("/dashboard");

  let users: AdminUser[] = [];
  let tasks: AdminTask[] = [];
  let databaseError: string | null = null;

  try {
    const client = await clientPromise;
    const [directory, records] = await Promise.all([
      getUserDirectory(),
      client
        .db()
        .collection("tasks")
        .find({})
        .sort({ createdAt: -1 })
        .toArray(),
    ]);

    users = directory.map(({ id, username, name, email }) => ({
      id,
      username,
      name,
      email,
    }));

    tasks = records.map((task) => {
      const taskStatus: TaskStatus = task.completed
        ? "completed"
        : normalizeTaskStatus(task.status, task.progress);
      return {
        id: task._id.toString(),
        title: String(task.title),
        description:
          typeof task.description === "string" ? task.description : "",
        projectName: typeof task.projectName === "string" ? task.projectName : "",
        status: taskStatus,
        priority: isTaskPriority(task.priority) ? task.priority : "low",
        progress: resolveTaskProgress(
          task.progress,
          taskStatus,
          Boolean(task.completed),
        ),
        dueDate: typeof task.dueDate === "string" ? task.dueDate : "",
        startDate:
          typeof task.startDate === "string" ? task.startDate : "",
        assignedAt:
          task.assignedAt instanceof Date
            ? task.assignedAt.toISOString()
            : String(task.assignedAt ?? task.createdAt ?? ""),
        lastUpdated:
          task.updatedAt instanceof Date
            ? task.updatedAt.toISOString()
            : String(task.updatedAt ?? ""),
        assigneeId:
          typeof task.assigneeId === "string" ? task.assigneeId : "",
        assigneeUsername:
          typeof task.assigneeUsername === "string"
            ? task.assigneeUsername
            : "",
        assigneeName:
          typeof task.assigneeName === "string"
            ? task.assigneeName
            : typeof task.assigneeUsername === "string"
              ? task.assigneeUsername
              : "",
        assigneeEmail:
          typeof task.assigneeEmail === "string" ? task.assigneeEmail : "",
      };
    });
  } catch (error) {
    console.error("Standalone admin dashboard data load failed:", error);
    databaseError =
      "Workspace data could not be loaded. Please refresh to try again.";
  }

  return (
    <StandaloneAdminDashboard
      username={user.username}
      users={users}
      tasks={tasks}
      databaseError={databaseError}
    />
  );
}
