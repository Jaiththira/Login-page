import { compare } from "bcryptjs";
import { createSession } from "@/lib/auth";
import { getUsersCollection, normalizeUsername } from "@/lib/users";

function redirectTo(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const usernameValue = formData.get("username");
    const passwordValue = formData.get("password");

    if (typeof usernameValue !== "string" || typeof passwordValue !== "string") {
      return redirectTo("/admin/login?error=invalid");
    }

    const username = normalizeUsername(usernameValue);
    if (!username || !passwordValue) {
      return redirectTo("/admin/login?error=invalid");
    }

    const users = await getUsersCollection();
    const user = await users.findOne({ username });
    if (
      !user ||
      user.username !== "admin" ||
      user.role !== "admin" ||
      !(await compare(passwordValue, user.passwordHash))
    ) {
      return redirectTo("/admin/login?error=invalid");
    }

    await createSession(
      { id: user._id.toString(), username: user.username, role: "admin" },
      formData.get("remember") === "on",
    );
    return redirectTo("/admin");
  } catch (error) {
    console.error("Admin login route error:", error);
    return redirectTo("/admin/login?error=db");
  }
}
