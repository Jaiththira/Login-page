import "server-only";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI ?? "";

if (!uri) {
  throw new Error("Missing MONGODB_URI environment variable");
}

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

function createClientPromise(): Promise<MongoClient> {
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10_000,
    connectTimeoutMS: 10_000,
    socketTimeoutMS: 15_000,
  });
  return client.connect();
}

const clientPromise =
  globalForMongo.mongoClientPromise ?? createClientPromise();

// Catch early unhandled rejections to prevent node server crashes
clientPromise.catch((err) => {
  console.warn("MongoDB connection notice:", err.message);
});

if (process.env.NODE_ENV !== "production") {
  globalForMongo.mongoClientPromise = clientPromise;
}

export default clientPromise;
