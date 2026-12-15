import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer: { stop: () => Promise<unknown> } | null = null;

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);

  if (env.USE_MEMORY_DB) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const fs = await import('node:fs');
    const systemBin = 'C:\\Program Files\\MongoDB\\Server\\6.0\\bin\\mongod.exe';
    const mongod = await MongoMemoryServer.create(
      fs.existsSync(systemBin) ? { binary: { systemBinary: systemBin } } : {},
    );
    memoryServer = mongod;
    const uri = mongod.getUri();
    await mongoose.connect(uri);
    console.log(`[DB] Connected to in-memory MongoDB at ${uri}`);
    return;
  }

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 15000,
  });
  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
