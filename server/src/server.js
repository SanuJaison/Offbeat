import os from 'node:os';

import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((entry) => entry && entry.family === 'IPv4' && !entry.internal)
    .map((entry) => entry.address);
}

async function start() {
  await connectDatabase();

  const server = app.listen(env.port, () => {
    console.log(`[api] listening on http://localhost:${env.port}/api`);
    if (!env.isProduction) {
      for (const address of lanAddresses()) {
        console.log(`[api] phone can reach it at http://${address}:${env.port}/api`);
      }
    }
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[api] port ${env.port} is already in use. Stop the other process or change PORT.`);
    } else {
      console.error('[api] server error:', error);
    }
    process.exit(1);
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[api] ${signal} received, shutting down`);

    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });

    // Do not hang forever if a connection refuses to close.
    setTimeout(() => process.exit(1), 10_000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (reason) => {
  console.error('[api] unhandled promise rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[api] uncaught exception:', error);
  process.exit(1);
});

start().catch((error) => {
  console.error(`[api] failed to start\n${error.message}`);
  process.exit(1);
});
