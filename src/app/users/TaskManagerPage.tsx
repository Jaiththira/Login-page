import { getSessionUser, isAdminUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import clientPromise from "@/lib/mongodb";
import { syncUserScores } from "@/lib/task-scores";
import {
  isTaskPriority,
  isTaskStatus,
  normalizeTaskStatus,
  resolveTaskProgress,
  type UserScoreSummary,
} from "@/lib/task-scoring";
import { getUserDirectory } from "@/lib/users";
import SignInPage from "../SignInPage";
import TaskManager, { type CompanyItem, type TaskItem } from "./TaskManager";
import type { TaskStatus } from "./Sidebar";

type TaskManagerPageProps = {
  searchParams: Promise<{ error?: string; status?: string }>;
  activeModule: "dashboard" | "task";
};

export default async function TaskManagerPage({
  searchParams,
  activeModule,
}: TaskManagerPageProps) {
  const { error, status } = await searchParams;
  const initialFilter = isTaskStatus(status) ? status : "all";
  const currentUser = await getSessionUser();

  if (!currentUser) {
    return <SignInPage error={error} />;
  }
  const currentUserIsAdmin = isAdminUser(currentUser);
  if (currentUserIsAdmin) redirect("/admin");

  let tasks: TaskItem[] = [];
  let companyRecords: CompanyItem[] = [];
  let directory: { id: string; username: string }[] = [
    { id: currentUser.id, username: currentUser.username },
  ];
  let userScores: UserScoreSummary[] = [];
  let dbError: string | null = null;

  try {
    const client = await clientPromise;
    const isAdmin = currentUserIsAdmin;
    const [records, userDirectory, scores, companies] = await Promise.all([
      client
        .db()
        .collection("tasks")
        .find(
          isAdmin ? {} : { assigneeId: currentUser.id },
        )
        .sort({ createdAt: -1 })
        .toArray(),
      getUserDirectory(),
      syncUserScores(),
      currentUserIsAdmin
        ? client.db().collection("companies").find({}).sort({ createdAt: -1 }).toArray()
        : Promise.resolve([]),
    ]);

    companyRecords = companies.map((company) => ({
      id: company._id.toString(),
      name: String(company.name ?? "Company"),
      industry: String(company.industry ?? ""),
      tier: String(company.tier ?? "growth"),
      location: String(company.location ?? ""),
      contact: String(company.contact ?? ""),
      revenue: String(company.revenue ?? ""),
      employees: String(company.employees ?? ""),
    }));

    const historyRecords = records.length
      ? await client.db().collection("taskProgressHistory").find({ taskId: { $in: records.map((task) => task._id) } }).sort({ updatedAt: -1 }).toArray()
      : [];
    const latestCommentByTask = new Map<string, string>();
    for (const update of historyRecords) if (!latestCommentByTask.has(String(update.taskId))) latestCommentByTask.set(String(update.taskId), String(update.comment ?? ""));

    directory = isAdmin
      ? userDirectory.map(({ id, username }) => ({ id, username }))
      : [{ id: currentUser.id, username: currentUser.username }];
    const usernameById = new Map(directory.map((u) => [u.id, u.username]));
    const nameById = new Map(userDirectory.map((u) => [u.id, u.name]));
    userScores = isAdmin ? scores : scores.filter((entry) => entry.id === currentUser.id);

    tasks = records.map((task) => {
      const taskStatus: TaskStatus = task.completed ? "completed" : normalizeTaskStatus(task.status, task.progress);

      return {
        id: task._id.toString(),
        title: String(task.title),
        description: typeof task.description === "string" ? task.description : "",
        projectName: typeof task.projectName === "string" ? task.projectName : "",
        status: taskStatus,
        priority: isTaskPriority(task.priority) ? task.priority : "low",
        progress: resolveTaskProgress(
          task.progress,
          taskStatus,
          Boolean(task.completed),
        ),
        dueDate: task.dueDate ? String(task.dueDate) : "",
        assigneeId:
          typeof task.assigneeId === "string" ? task.assigneeId : currentUser.id,
        assigneeUsername:
          typeof task.assigneeUsername === "string"
            ? task.assigneeUsername
            : currentUser.username,
        assigneeName: typeof task.assigneeName === "string" ? task.assigneeName : (nameById.get(String(task.assigneeId ?? "")) ?? currentUser.username),
        assignedByUsername:
          typeof task.userId === "string"
            ? (usernameById.get(task.userId) ?? "")
            : "",
        canDelete: task.userId === currentUser.id,
        latestComment: latestCommentByTask.get(task._id.toString()) ?? "",
        startDate: typeof task.startDate === "string" ? task.startDate : "",
        assignedAt: task.assignedAt instanceof Date ? task.assignedAt.toISOString() : String(task.assignedAt ?? task.createdAt ?? ""),
        completedAt: task.completedAt instanceof Date ? task.completedAt.toISOString() : String(task.completedAt ?? ""),
        lastUpdated: task.updatedAt instanceof Date ? task.updatedAt.toISOString() : String(task.updatedAt ?? ""),
      };
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Database connection failed";
    console.error("TaskManagerPage Database Connection Warning:", message);
    dbError = message;
  }

  return (
    <TaskManager
      key={initialFilter}
      username={currentUser.username}
      isAdmin={currentUserIsAdmin}
      userId={currentUser.id}
      accounts={directory}
      initialTasks={tasks}
      initialUserScores={userScores}
      companyRecords={companyRecords}
      initialFilter={initialFilter}
      activeModule={activeModule}
      dbError={dbError}
    />
  );
}
