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
    console.error("Login form parsing failed:", error);
    return redirectTo("/login?error=server");
  }

  const usernameValue = formData.get("username");
  const passwordValue = formData.get("password");
  if (typeof usernameValue !== "string" || typeof passwordValue !== "string") {
    return redirectTo("/login?error=invalid");
  }

  const username = normalizeUsername(usernameValue);
  if (!username || !passwordValue) {
    return redirectTo("/login?error=invalid");
  }

  let user;
  try {
    const users = await getUsersCollection();
    user = await users.findOne({ username });
  } catch (error) {
    console.error("Login database lookup failed:", error);
    return redirectTo("/login?error=db");
  }

  if (!user) return redirectTo("/login?error=invalid");

  let passwordMatches: boolean;
  try {
    passwordMatches = await compare(passwordValue, user.passwordHash);
  } catch (error) {
    console.error("Login password verification failed:", error);
    return redirectTo("/login?error=server");
  }
  if (!passwordMatches) return redirectTo("/login?error=invalid");

  try {
    await createSession(
      { id: user._id.toString(), username: user.username, role: user.role === "admin" && user.username === "admin" ? "admin" : "user" },
      formData.get("remember") === "on",
    );
  } catch (error) {
    console.error("Login session creation failed:", error);
    return redirectTo("/login?error=server");
  }

  return redirectTo(
    user.role === "admin" && user.username === "admin" ? "/admin" : "/dashboard",
  );
}
