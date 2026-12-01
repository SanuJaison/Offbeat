import mongoose from 'mongoose';
import { env } from './env.js';

// Models can be imported before connect() completes; keep initialization buffered.
// Requests only start after connection and index creation have succeeded.
mongoose.set('bufferTimeoutMS', 5000);

export async function connectDatabase() {
  try {
    await mongoose.connect(env.mongoUri, { dbName: env.databaseName, serverSelectionTimeoutMS: 10000 });
  } catch {
    // Driver errors can contain credentials or the connection string. Keep startup output safe.
    throw new Error('MongoDB connection failed. Check the Atlas network allowlist and service environment connection settings.');
  }
}

export function disconnectDatabase() { return mongoose.disconnect(); }
export function databaseConnected() { return mongoose.connection.readyState === 1; }
