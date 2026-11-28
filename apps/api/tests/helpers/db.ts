import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mem: MongoMemoryServer | null = null;

/** Start a throwaway in-memory MongoDB and connect mongoose to it. Use in beforeAll. */
export async function startTestDb(): Promise<void> {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: "test" });
}

/** Disconnect and stop the in-memory MongoDB. Use in afterAll. */
export async function stopTestDb(): Promise<void> {
  await mongoose.disconnect();
  await mem?.stop();
  mem = null;
}

/** Delete all documents from every collection (keeps indexes). */
export async function clearTestDb(): Promise<void> {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}
