import { compare } from "bcryptjs";
import { createSession } from "@/lib/auth";
import { getUsersCollection, normalizeUsername } from "@/lib/users";

function redirectTo(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (error) {
    console.error("Admin login form parsing failed:", error);
    return redirectTo("/admin/login?error=server");
  }

  const usernameValue = formData.get("username");
  const passwordValue = formData.get("password");
  if (typeof usernameValue !== "string" || typeof passwordValue !== "string") {
    return redirectTo("/admin/login?error=invalid");
  }

  const username = normalizeUsername(usernameValue);
  if (!username || !passwordValue) {
    return redirectTo("/admin/login?error=invalid");
  }

  let user;
  try {
    const users = await getUsersCollection();
    user = await users.findOne({ username });
  } catch (error) {
    console.error("Admin login database lookup failed:", error);
    return redirectTo("/admin/login?error=db");
  }

  if (!user || user.username !== "admin" || user.role !== "admin") {
    return redirectTo("/admin/login?error=invalid");
  }

  let passwordMatches: boolean;
  try {
    passwordMatches = await compare(passwordValue, user.passwordHash);
  } catch (error) {
    console.error("Admin login password verification failed:", error);
    return redirectTo("/admin/login?error=server");
  }
  if (!passwordMatches) return redirectTo("/admin/login?error=invalid");

  try {
    await createSession(
      { id: user._id.toString(), username: user.username, role: "admin" },
      formData.get("remember") === "on",
    );
  } catch (error) {
    console.error("Admin login session creation failed:", error);
    return redirectTo("/admin/login?error=server");
  }

  return redirectTo("/admin");
}
