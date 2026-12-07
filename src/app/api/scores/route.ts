import { getSessionUser, isAdminUser } from "@/lib/auth";
import { syncUserScores } from "@/lib/task-scores";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const scores = await syncUserScores();
  return Response.json({ scores: isAdminUser(user) ? scores : scores.filter((entry) => entry.id === user.id) });
}
