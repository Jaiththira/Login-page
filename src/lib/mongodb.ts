import "server-only";
import dns from "node:dns";
import { MongoClient } from "mongodb";

// Configure public DNS servers to resolve MongoDB Atlas SRV records
// on Windows and local networks where SRV queries fail with ECONNREFUSED
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Ignore if custom DNS cannot be configured in the current environment
}

const uri = process.env.MONGODB_URI ?? "";

if (!uri) {
  throw new Error("Missing MONGODB_URI environment variable");
}

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

function createClientPromise(): Promise<MongoClient> {
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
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
