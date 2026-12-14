import "server-only";

import clientPromise from "@/lib/mongodb";
import type { Collection, ObjectId } from "mongodb";

export type UserDocument = {
  username: string;
  name?: string;
  email?: string;
  role?: "admin" | "user";
  passwordHash: string;
  createdAt: Date;
};

export type DirectoryUser = {
  id: string;
  username: string;
  name: string;
  email: string;
  createdAt: Date;
};

export function normalizeUsername(value: string) {
  const username = value.trim().toLowerCase();
  return /^[a-z0-9._-]{3,32}$/.test(username) ? username : null;
}

export async function getUsersCollection(): Promise<Collection<UserDocument>> {
  const client = await clientPromise;
  return client.db().collection<UserDocument>("users");
}

export async function getUserDirectory(): Promise<DirectoryUser[]> {
  const users = await getUsersCollection();
  const records = await users
    .find({ role: { $ne: "admin" }, username: { $ne: "admin" } }, { projection: { _id: 1, username: 1, name: 1, email: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .maxTimeMS(10_000)
    .toArray();

  return records.map((user: { _id: ObjectId; username: string; name?: string; email?: string; createdAt: Date }) => ({
    id: user._id.toString(),
    username: user.username,
    name: typeof user.name === "string" && user.name ? user.name : user.username,
    email: typeof user.email === "string" ? user.email : "",
    createdAt: user.createdAt,
  }));
}
