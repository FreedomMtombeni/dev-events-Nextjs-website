import mongoose, { Mongoose } from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI as string;

if (!MONGODB_URI) {
  throw new Error(
    "Please define the MONGODB_URI environment variable in .env.local"
  );
}

/**
 * Cached connection interface stored on the global object.
 * This prevents multiple connections from being created
 * during hot-reloads in Next.js development mode.
 */
interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

/**
 * Extend the NodeJS global type to include our mongoose cache,
 * so TypeScript is aware of it across hot-reloads.
 */
declare global {
  // eslint-disable-next-line no-var
  var mongoose: MongooseCache | undefined;
}

// Use the existing cached connection if available, otherwise initialise a fresh cache.
const cached: MongooseCache = global.mongoose ?? { conn: null, promise: null };

// Persist the cache on the global object so it survives hot-reloads.
global.mongoose = cached;

/**
 * Establishes (or reuses) a Mongoose connection to MongoDB.
 *
 * On the first call a new connection promise is created and stored in the
 * cache. Subsequent calls return the already-resolved connection, avoiding
 * the overhead of opening multiple connections — especially important in
 * Next.js where API routes are re-evaluated on every request in dev mode.
 */
export async function connectToDatabase(): Promise<Mongoose> {
  // Return the existing connection immediately if it is already established.
  if (cached.conn) {
    return cached.conn;
  }

  // If no connection attempt is in flight, start one.
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      // Keeps the connection alive through load-balanced environments.
      bufferCommands: false,
    });
  }

  try {
    // Await the pending promise and cache the resolved connection only on success.
    cached.conn = await cached.promise;
  } catch (error) {
    // Clear the failed promise so the next call starts a fresh connection attempt.
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}
