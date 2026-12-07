import { hash } from "bcryptjs";
import { MongoServerError } from "mongodb";
import { createSession } from "@/lib/auth";
import { getUsersCollection, normalizeUsername } from "@/lib/users";

const PASSWORD_MIN_LENGTH = 12;
const BCRYPT_MAX_BYTES = 72;

function redirectTo(request: Request, path: string) {
  return Response.redirect(new URL(path, request.url), 303);
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const usernameValue = formData.get("username");
    const nameValue = formData.get("name");
    const emailValue = formData.get("email");
    const passwordValue = formData.get("password");

    if (typeof usernameValue !== "string" || typeof passwordValue !== "string") {
      return redirectTo(request, "/signup?error=invalid");
    }

    const username = normalizeUsername(usernameValue);
    const name = typeof nameValue === "string" ? nameValue.trim() : "";
    const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
    if (
      !username || username === "admin" ||
      name.length < 2 || name.length > 80 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      passwordValue.length < PASSWORD_MIN_LENGTH ||
      Buffer.byteLength(passwordValue) > BCRYPT_MAX_BYTES
    ) {
      return redirectTo(request, "/signup?error=invalid");
    }

    const users = await getUsersCollection();
    await users.createIndex({ username: 1 }, { unique: true });
    await users.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });

    try {
      const result = await users.insertOne({
        username,
        name,
        email,
        passwordHash: await hash(passwordValue, 12),
        role: "user",
        createdAt: new Date(),
      });

      await createSession({ id: result.insertedId.toString(), username, role: "user" });
      return redirectTo(request, "/dashboard");
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        return redirectTo(request, "/signup?error=taken");
      }
      throw error;
    }
  } catch (error) {
    console.error("Signup route error:", error);
    return redirectTo(request, "/signup?error=db");
  }
}
