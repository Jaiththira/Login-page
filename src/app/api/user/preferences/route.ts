import { getSessionUser, isAdminUser } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

type UserPreferences = {
  timeZone: string;
  remindersEnabled: boolean;
  reminderDays: number;
};

const defaultPreferences: UserPreferences = {
  timeZone: "UTC",
  remindersEnabled: true,
  reminderDays: 2,
};

function isValidTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function normalizePreferences(value: unknown): UserPreferences {
  const input =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? value as Record<string, unknown>
      : {};
  return {
    timeZone:
      typeof input.timeZone === "string" && isValidTimeZone(input.timeZone)
        ? input.timeZone
        : defaultPreferences.timeZone,
    remindersEnabled:
      typeof input.remindersEnabled === "boolean"
        ? input.remindersEnabled
        : defaultPreferences.remindersEnabled,
    reminderDays:
      typeof input.reminderDays === "number" &&
      Number.isInteger(input.reminderDays) &&
      input.reminderDays >= 0 &&
      input.reminderDays <= 7
        ? input.reminderDays
        : defaultPreferences.reminderDays,
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdminUser(user)) {
    return Response.json({ error: "User-only resource" }, { status: 403 });
  }
  const db = (await clientPromise).db();
  const record = await db.collection("userPreferences").findOne({ userId: user.id });
  return Response.json(normalizePreferences(record?.preferences));
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdminUser(user)) {
    return Response.json({ error: "User-only resource" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "Invalid preferences" }, { status: 400 });
  }
  const input = body as Record<string, unknown>;
  if (
    typeof input.timeZone !== "string" ||
    input.timeZone.length > 100 ||
    !isValidTimeZone(input.timeZone)
  ) {
    return Response.json({ error: "Choose a valid time zone" }, { status: 400 });
  }
  if (typeof input.remindersEnabled !== "boolean") {
    return Response.json({ error: "Reminder setting must be enabled or disabled" }, { status: 400 });
  }
  if (
    typeof input.reminderDays !== "number" ||
    !Number.isInteger(input.reminderDays) ||
    input.reminderDays < 0 ||
    input.reminderDays > 7
  ) {
    return Response.json({ error: "Reminder window must be between 0 and 7 days" }, { status: 400 });
  }

  const preferences: UserPreferences = {
    timeZone: input.timeZone,
    remindersEnabled: input.remindersEnabled,
    reminderDays: input.reminderDays,
  };
  const db = (await clientPromise).db();
  await db.collection("userPreferences").updateOne(
    { userId: user.id },
    { $set: { userId: user.id, preferences, updatedAt: new Date() } },
    { upsert: true },
  );
  return Response.json(preferences);
}
