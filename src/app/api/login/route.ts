import { compare } from "bcryptjs";
import { createSession } from "@/lib/auth";
import { getUsersCollection, normalizeUsername } from "@/lib/users";

function redirectTo(request: Request, path: string) {
  return Response.redirect(new URL(path, request.url), 303);
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const usernameValue = formData.get("username");
    const passwordValue = formData.get("password");

    if (typeof usernameValue !== "string" || typeof passwordValue !== "string") {
      return redirectTo(request, "/login?error=invalid");
    }

    const username = normalizeUsername(usernameValue);
    if (!username || !passwordValue) {
      return redirectTo(request, "/login?error=invalid");
    }

    const users = await getUsersCollection();
    const user = await users.findOne({ username });
    if (!user || !(await compare(passwordValue, user.passwordHash))) {
      return redirectTo(request, "/login?error=invalid");
    }

    await createSession(
      { id: user._id.toString(), username: user.username, role: user.role === "admin" && user.username === "admin" ? "admin" : "user" },
      formData.get("remember") === "on",
    );
    return redirectTo(request, user.role === "admin" && user.username === "admin" ? "/admin" : "/dashboard");
  } catch (error) {
    console.error("Login route error:", error);
    return redirectTo(request, "/login?error=db");
  }
}
