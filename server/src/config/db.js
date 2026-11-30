import mongoose from 'mongoose';
import { env } from './env.js';

const CONNECTION_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

function redactCredentials(uri) {
  return uri.replace(/\/\/([^:/@]+):([^@]+)@/, '//$1:****@');
}

export async function connectDatabase() {
  try {
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000 });
  } catch (error) {
    throw new Error(
      `Could not connect to MongoDB at ${redactCredentials(env.mongoUri)}.\n` +
        'Start the local MongoDB service, or set MONGODB_URI to an Atlas connection string.\n' +
        `Original error: ${error.message}`,
    );
  }

  console.log(`[db] connected to "${mongoose.connection.name}" on ${mongoose.connection.host}`);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

export function databaseState() {
  return CONNECTION_STATES[mongoose.connection.readyState] ?? 'unknown';
}

export function databaseName() {
  return mongoose.connection.name || null;
}
