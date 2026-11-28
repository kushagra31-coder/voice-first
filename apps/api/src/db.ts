import mongoose from "mongoose";

export async function connectDb(url: string): Promise<void> {
  mongoose.set("strictQuery", true);
  await mongoose.connect(url, { serverSelectionTimeoutMS: 10_000 });
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}

export function isDbUp(): boolean {
  return mongoose.connection.readyState === 1;
}
