import "server-only";
import { Db, MongoClient } from "mongodb";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var _mongoIndexesPromise: Promise<void> | undefined;
}

export class DatabaseConfigError extends Error {
  constructor(message = "MONGODB_URI is not configured.") {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new DatabaseConfigError(
      "MONGODB_URI environment variable is missing. Configure it in .env.local or Vercel environment variables."
    );
  }
  return uri;
}

function getClientPromise(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 15000,
    });
    globalThis._mongoClientPromise = client.connect().catch((err) => {
      globalThis._mongoClientPromise = undefined;
      throw err;
    });
  }
  return globalThis._mongoClientPromise;
}

async function ensureIndexes(db: Db): Promise<void> {
  if (!globalThis._mongoIndexesPromise) {
    globalThis._mongoIndexesPromise = (async () => {
      await Promise.all([
        db.collection("users").createIndex({ email: 1 }, { unique: true }),
        db
          .collection("songs")
          .createIndex({ userId: 1, updatedAt: -1 }),
        db
          .collection("songs")
          .createIndex({ shareId: 1 }, { unique: true }),
        db
          .collection("rate_limits")
          .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db
          .collection("rate_limits")
          .createIndex({ key: 1 }, { unique: true }),
      ]);
    })().catch((err) => {
      globalThis._mongoIndexesPromise = undefined;
      throw err;
    });
  }
  return globalThis._mongoIndexesPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  const dbName = process.env.MONGODB_DB?.trim() || undefined;
  const db = client.db(dbName);
  await ensureIndexes(db);
  return db;
}

export function classifyDatabaseError(
  scope: string,
  err: unknown,
  fallbackMessage: string
): { status: number; message: string } {
  if (err instanceof DatabaseConfigError) {
    return { status: 503, message: err.message };
  }

  const code =
    typeof err === "object" && err !== null && "code" in err
      ? (err as { code?: unknown }).code
      : undefined;
  const name = err instanceof Error ? err.name : "";
  const rawMessage = err instanceof Error ? err.message : "";

  console.error(`[${scope}]`, err);

  if (code === 8000 || rawMessage.toLowerCase().includes("bad auth")) {
    return {
      status: 503,
      message:
        "Database authentication failed. Check MONGODB_URI username/password in .env.local.",
    };
  }

  if (
    name === "MongoServerSelectionError" ||
    name === "MongoNetworkError" ||
    name === "MongoNetworkTimeoutError"
  ) {
    return {
      status: 503,
      message:
        "Could not reach MongoDB Atlas. Check Network Access IP allowlist and MONGODB_URI.",
    };
  }

  return { status: 500, message: fallbackMessage };
}

